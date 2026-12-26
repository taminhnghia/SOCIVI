/** Server-only RWA pilot: a scoped Google credential and exact A:V publishing queue. */
import crypto from "node:crypto";
import { defaultPlatformStore } from "../persistence/workspacePlatformStore";
import { defaultV29Store, type V29DurableEnterpriseStore, type V29StoredRecord } from "../persistence/v29DurableStore";
import { getMetaGraphApiBase, type FetchLike } from "../integrations/social/providers";
import { getCustomerZeroConfig, validateOrderedMediaManifest, MEDIA_ORDERING_POLICIES, evaluatePostReadback, type OrderedMediaAssetManifest } from "./customerZeroService";
import { parseGoogleResourceUrl, readPrivateDriveMediaBytes, retryPendingSheetWritebacks, enqueueSheetWritebackOnly, type SheetWritebackTask } from "./googleWorkspaceSyncService";
import { createCanonicalProviderPublisher, type CanonicalMediaBinaryLoader } from "./sociviV211LiveService";
import { runV210SchedulerTick } from "./sociviV210Service";
import { confirmV29PublishSuccess, decryptCredentialVersioned, type V29SocialAccountRecord, type V29PublishJobRecord } from "./sociviV29EnterpriseService";

const HEADER = ["Mã bài / post_code","Kênh / page_name","Page ID","Loại / format","Giờ đăng ICT (ISO 8601)","Múi giờ","Caption VI–EN","Ảnh 01 URL","Ảnh 02 URL","Ảnh 03 URL","Ảnh 01 Drive ID","Ảnh 02 Drive ID","Ảnh 03 Drive ID","Thư mục Drive","Duyệt nội dung","QC ảnh","Tự động đăng","Trạng thái","Facebook Post ID","Link bài đã đăng","Lần xác minh cuối","Lỗi / ghi chú"];
const QUEUE = "'Hàng đợi xuất bản'!A:V";
const trim = (v: unknown) => String(v ?? "").trim();
const upper = (v: unknown) => trim(v).toUpperCase();
const validId = (v: string) => /^[A-Za-z0-9_-]{12,120}$/.test(v);
const markerKey=(page:string,code:string)=>`pilot:${page}:${code.toUpperCase()}`;
const markerId=(page:string,code:string)=>`feed_dispatch_${crypto.createHash("sha256").update(markerKey(page,code)).digest("hex").slice(0,32)}`;
type PilotOptions = { workspaceId: string; store?: V29DurableEnterpriseStore; env?: NodeJS.ProcessEnv; fetchFn?: FetchLike; };
type Marker=V29StoredRecord & {externalPostId?:string;jobId?:string;pageId?:string;uploadedMediaIds?:string[];dispatchedAt?:string};

export async function getPilotGoogleAccessToken(options: PilotOptions): Promise<string | null> {
  const env=options.env??process.env;
  const cfg=await getCustomerZeroConfig(options.workspaceId,options.store??defaultV29Store);
  if(!env.SOCIVI_GOOGLE_SHEET_ID||!env.SOCIVI_GOOGLE_DRIVE_FOLDER_ID||!env.SOCIVI_PILOT_PAGE_ID||
    parseGoogleResourceUrl(cfg.googleSheetUrl,"sheet")?.id!==env.SOCIVI_GOOGLE_SHEET_ID||
    parseGoogleResourceUrl(cfg.googleDriveFolderUrl,"drive_folder")?.id!==env.SOCIVI_GOOGLE_DRIVE_FOLDER_ID||
    cfg.expectedCanonicalPageId!==env.SOCIVI_PILOT_PAGE_ID||env.SOCIVI_GOOGLE_WORKSPACE_ID?.trim()!==options.workspaceId||
    !env.SOCIVI_GOOGLE_REFRESH_TOKEN||!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET) return null;
  try {
    const response=await (options.fetchFn??fetch)("https://oauth2.googleapis.com/token",{
      method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({grant_type:"refresh_token",refresh_token:env.SOCIVI_GOOGLE_REFRESH_TOKEN,client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET}),
      signal:AbortSignal.timeout(10000)});
    if(!response.ok) return null;
    return ((await response.json()) as {access_token?:string}).access_token||null;
  } catch {return null;}
}

async function findQueueRow(sheetId:string,code:string,pageId:string,token:string,fetchFn:FetchLike) {
  const r=await fetchFn(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(QUEUE)}?valueRenderOption=UNFORMATTED_VALUE`,{
    method:"GET",headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(10000)});
  if(!r.ok) throw new Error("QUEUE_READ_FAILED");
  const rows=((await r.json()) as {values?:unknown[][]}).values??[];
  if(!HEADER.every((h,i)=>trim(rows[0]?.[i])===h)) throw new Error("QUEUE_SCHEMA_MISMATCH");
  const matches=rows.slice(1).map((row,i)=>({row,rowNumber:i+2})).filter(({row})=>upper(row[0])===upper(code));
  if(matches.length!==1||trim(matches[0].row[2])!==pageId) throw new Error("QUEUE_CODE_OR_PAGE_MISMATCH");
  return matches[0];
}

async function writeVerifiedQueueRow(task:Pick<SheetWritebackTask,"sheetId"|"contentCode"|"externalPostId"|"permalink"|"actualPublishedAt"|"verificationStatus">,pageId:string,token:string,fetchFn:FetchLike) {
  try {
    if(!task.verificationStatus||!["NEEDS_VISUAL_REVIEW","PUBLISHED_VERIFIED"].includes(task.verificationStatus)) return {ok:false,error:"WRITEBACK_VERIFICATION_STATUS_REQUIRED"};
    const {row,rowNumber}=await findQueueRow(task.sheetId,task.contentCode,pageId,token,fetchFn);
    if(trim(row[18])&&trim(row[18])!==task.externalPostId) return {ok:false,error:"QUEUE_POST_ID_CONFLICT"};
    if(["PUBLISHED","PUBLISHED_VERIFIED"].includes(upper(row[17]))) return {ok:trim(row[18])===task.externalPostId,error:trim(row[18])===task.externalPostId?undefined:"QUEUE_ALREADY_PUBLISHED"};
    const status=task.verificationStatus==="PUBLISHED_VERIFIED"?"PUBLISHED":"NEEDS_VISUAL_REVIEW";
    const range=`'Hàng đợi xuất bản'!R${rowNumber}:V${rowNumber}`;
    const res=await fetchFn(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(task.sheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,{
      method:"PUT",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},
      body:JSON.stringify({range,values:[[status,task.externalPostId,task.permalink,task.actualPublishedAt,status==="PUBLISHED"?"Verified by provider and visual review":"Provider readback passed; verify visual order 01–02–03; never repost"]]}),
      signal:AbortSignal.timeout(10000)});
    return res.ok?{ok:true}:{ok:false,error:`SHEET_WRITE_HTTP_${res.status}`};
  } catch {return {ok:false,error:"SHEET_WRITEBACK_FAILED"};}
}

export async function retryPilotSheetWritebacks(options:PilotOptions) {
  const store=options.store??defaultV29Store;
  const config=await getCustomerZeroConfig(options.workspaceId,store);
  const sheet=parseGoogleResourceUrl(config.googleSheetUrl,"sheet");
  const token=await getPilotGoogleAccessToken(options);
  return retryPendingSheetWritebacks({workspaceId:options.workspaceId,writeRowFn:async task=>{
    if(!token||!sheet||task.sheetId!==sheet.id||!config.expectedCanonicalPageId) return {ok:false,error:"SCOPED_GOOGLE_CONNECTION_REQUIRED"};
    return writeVerifiedQueueRow(task,config.expectedCanonicalPageId,token,options.fetchFn??fetch);
  }},store);
}

export function createCustomerZeroWorkerPublisher(options:PilotOptions) {
  const {workspaceId}=options,store=options.store??defaultV29Store,fetchFn=options.fetchFn??fetch,env=options.env??process.env;
  return async(job:V29PublishJobRecord)=>{
    const item=defaultPlatformStore.ensureWorkspace(workspaceId).contentItems.find(x=>x.id===job.contentId);
    if(!/^RWA\d+$/i.test(job.contentCode||"")&&!/^RWA\d+$/i.test(item?.contentCode||"")) return createCanonicalProviderPublisher({workspaceId,store,fetchFn,env})(job);
    const fail=(error:string)=>({outcome:"failed" as const,error});
    let publisherStarted=false;
    try{
      const cfg=await getCustomerZeroConfig(workspaceId,store);
      if(cfg.dryRunMode||!cfg.livePublishEnabled||cfg.channelKillSwitch)return fail("PILOT_LIVE_DISABLED");
      if(!item||item.workspaceId!==workspaceId||item.contentCode!==job.contentCode||item.approvalStatus!=="approved"||item.brandId!==cfg.brandId||job.providerId!=="facebook_pages")return fail("PILOT_CONTENT_NOT_APPROVED");
      const acct=await store.get<V29SocialAccountRecord>(workspaceId,"socialAccounts",job.accountId),pageId=cfg.expectedCanonicalPageId;
      if(!acct||!pageId||acct.externalAccountId!==pageId||acct.workspaceId!==workspaceId||!acct.verifiedByProvider)return fail("PILOT_PAGE_MISMATCH");
      const sheet=parseGoogleResourceUrl(cfg.googleSheetUrl,"sheet"),root=parseGoogleResourceUrl(cfg.googleDriveFolderUrl,"drive_folder"),token=await getPilotGoogleAccessToken(options);
      if(!sheet||!root||!token)return fail("SCOPED_GOOGLE_CONNECTION_REQUIRED");
      const {row}=await findQueueRow(sheet.id,item.contentCode,pageId,token,fetchFn);
      if(trim(row[18])||["PUBLISHED","PUBLISHED_VERIFIED","NEEDS_VISUAL_REVIEW","CONFIRMATION_PENDING"].includes(upper(row[17])))return {outcome:"uncertain" as const,error:"QUEUE_ALREADY_DISPATCHED_OR_PUBLISHED; RECONCILE, NEVER REPOST"};
      if(trim(row[1])!==cfg.selectedChannelName||upper(row[3])!=="MULTI_IMAGE")return fail("QUEUE_CHANNEL_OR_FORMAT_MISMATCH");
      if(upper(row[14])!=="APPROVED"||upper(row[15])!=="PASSED"||upper(row[16])!=="TRUE"||!["READY","READY_AUTO","SCHEDULED","QUEUED"].includes(upper(row[17])))return fail("QUEUE_APPROVAL_OR_AUTO_GATE_CLOSED");
      const caption=[item.captionVi?.trim(),item.captionEn?.trim()].filter(Boolean).join("\n\n")||item.title||"";
      if(trim(row[6])!==caption.trim())return fail("QUEUE_CAPTION_CHANGED");
      if(Date.parse(trim(row[4]))!==Date.parse(job.scheduledAtUtc)||Date.parse(trim(row[4]))>Date.now())return fail("QUEUE_SCHEDULE_MISMATCH");
      const folder=parseGoogleResourceUrl(trim(row[13]),"drive_folder"),ids=row.slice(10,13).map(trim);
      if(!folder||ids.length!==3||ids.some(id=>!validId(id))||new Set(ids).size!==3)return fail("QUEUE_MEDIA_MISSING");
      if(item.mediaFilenames.length!==3||item.matchedMediaIds.length!==3||!ids.every((id,i)=>item.matchedMediaIds[i]==="drive:"+id&&item.mediaFilenames[i].toLowerCase()===`${item.contentCode}-0${i+1}.png`.toLowerCase()))return fail("QUEUE_ASSETS_CHANGED_SINCE_APPROVAL");
      const meta=await fetchFn(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folder.id)}?fields=id,name,mimeType,parents,trashed`,{method:"GET",headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(10000)});
      if(!meta.ok)return fail("DRIVE_FOLDER_READ_FAILED");
      const fm=await meta.json() as {id?:string;name?:string;mimeType?:string;parents?:string[];trashed?:boolean};
      if(fm.id!==folder.id||fm.trashed||fm.mimeType!=="application/vnd.google-apps.folder"||!fm.parents?.includes(root.id)||!upper(fm.name).startsWith(upper(item.contentCode)))return fail("DRIVE_FOLDER_SCOPE_MISMATCH");
      const manifests:OrderedMediaAssetManifest[]=[];
      const binaries=new Map<string,Awaited<ReturnType<typeof readPrivateDriveMediaBytes>>>();
      for(let i=0;i<3;i++){
        const b=await readPrivateDriveMediaBytes({fileId:ids[i],expectedFolderId:folder.id,accessToken:token,fetchFn});
        if(!b.ok)return fail(b.code);
        const bytes=Buffer.from(b.bytes),filename=`${item.contentCode}-0${i+1}.png`;
        if(b.filename.toLowerCase()!==filename.toLowerCase()||b.mimeType!=="image/png"||bytes.length<33||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.toString("ascii",12,16)!=="IHDR")return fail("DRIVE_FILENAME_OR_PNG_INVALID");
        const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
        if(width!==1080||height!==(i===0?1350:1080))return fail("DRIVE_IMAGE_DIMENSIONS_INVALID");
        binaries.set(ids[i],b);
        manifests.push({assetId:ids[i],workspaceId,driveFileId:ids[i],folderId:folder.id,filename:b.filename,orderIndex:i+1,mediaKind:"image",sha256:b.sha256,sizeBytes:b.sizeBytes,mimeType:b.mimeType,mimeMagicVerified:b.mimeMagicVerified,width,height,rightsConfirmed:true,cipVersion:cfg.cipVersion,verifiedAt:new Date().toISOString()});
      }
      const policyId=cfg.orderingPolicyId in MEDIA_ORDERING_POLICIES?cfg.orderingPolicyId:"standard_01_02_03";
      if(!validateOrderedMediaManifest({workspaceId,expectedFolderId:folder.id,format:"rwa_three_image",assets:manifests,policyId}).ok)return fail("MEDIA_MANIFEST_INVALID");
      const loadMediaBytes:CanonicalMediaBinaryLoader=async asset=>{
        const b=binaries.get(asset.assetId);
        if(!b?.ok||b.sha256!==asset.sha256)return {ok:false,error:"MEDIA_HASH_MISMATCH"};
        return {ok:true,bytes:b.bytes,mimeType:b.mimeType,filename:b.filename};
      };
      publisherStarted=true;
      return await createCanonicalProviderPublisher({workspaceId,store,fetchFn,env,orderingPolicyId:policyId,mediaManifestByContentId:()=>manifests,loadMediaBytes,visualOrderVerified:false,protectFeedDispatch:true,feedDispatchKey:markerKey(pageId,item.contentCode),sheetWriteback:{sheetId:sheet.id,sheetRange:QUEUE,writeFn:p=>writeVerifiedQueueRow({sheetId:sheet.id,contentCode:p.contentCode,externalPostId:p.postId,permalink:p.permalink,actualPublishedAt:p.actualTime,verificationStatus:p.verificationStatus},pageId,token,fetchFn)}})(job);
    }catch{return publisherStarted?{outcome:"uncertain" as const,error:"PILOT_EXECUTION_UNCERTAIN: reconcile only"}:fail("PILOT_PREFLIGHT_FAILED");}
  };
}
export function runCustomerZeroWorkerTick(options:PilotOptions & {workerId:string;batchSize?:number;cadenceSeconds?:number;nowMs?:number}) {
  return runV210SchedulerTick({workspaceId:options.workspaceId,workerId:options.workerId,batchSize:options.batchSize,cadenceSeconds:options.cadenceSeconds,nowMs:options.nowMs,providerPublisher:createCustomerZeroWorkerPublisher(options)},options.store??defaultV29Store,options.env??process.env);
}
/** Human confirms exact displayed order, and a fresh provider GET verifies the post. */
export async function confirmPilotVisualReview(options:PilotOptions & {jobId:string;postId:string;actor:string;visualOrderConfirmed:boolean}) {
  const store=options.store??defaultV29Store,env=options.env??process.env,fetchFn=options.fetchFn??fetch,ws=options.workspaceId;
  const fail=(error:string)=>({ok:false as const,error});
  if(!options.visualOrderConfirmed)return fail("VISUAL_REVIEW_REQUIRED");
  try{
    const cfg=await getCustomerZeroConfig(ws,store),sheet=parseGoogleResourceUrl(cfg.googleSheetUrl,"sheet");
    const job=await store.get<V29PublishJobRecord>(ws,"publishingJobs",options.jobId);
    if(!job||job.state!=="confirmation_pending"||!/^RWA\d+$/i.test(job.contentCode))return fail("REVIEW_JOB_NOT_PENDING");
    const item=defaultPlatformStore.ensureWorkspace(ws).contentItems.find(x=>x.id===job.contentId);
    const account=await store.get<V29SocialAccountRecord>(ws,"socialAccounts",job.accountId);
    if(!item||!account||account.workspaceId!==ws||!account.verifiedByProvider||account.externalAccountId!==cfg.expectedCanonicalPageId||env.SOCIVI_PILOT_PAGE_ID!==account.externalAccountId||!sheet)return fail("REVIEW_SCOPE_MISMATCH");
    const pageId=account.externalAccountId,marker=await store.get<Marker>(ws,"auditEvents",markerId(pageId,item.contentCode));
    if(!marker||marker.jobId!==job.jobId||marker.pageId!==pageId||marker.externalPostId!==options.postId||marker.uploadedMediaIds?.length!==3)return fail("REVIEW_POST_ID_MISMATCH");
    const cred=await store.get<V29StoredRecord & {accessEnvelope?:string;revoked?:boolean}>(ws,"encryptedCredentials",job.accountId);
    if(!cred?.accessEnvelope||cred.revoked)return fail("META_CREDENTIAL_REQUIRED");
    const token=decryptCredentialVersioned(cred.accessEnvelope,env);
    const response=await fetchFn(`${getMetaGraphApiBase(env)}/${encodeURIComponent(options.postId)}?fields=id,permalink_url,message,is_published,from,attachments{subattachments,media_type}`,{method:"GET",headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(10000)});
    if(!response.ok)return fail("META_READBACK_FAILED");
    const data=await response.json() as {id?:string;permalink_url?:string;message?:string;is_published?:boolean;from?:{id?:string};attachments?:{data?:Array<{subattachments?:{data?:unknown[]}}>}};
    const caption=[item.captionVi?.trim(),item.captionEn?.trim()].filter(Boolean).join("\n\n")||item.title||"";
    const verified=evaluatePostReadback({expectedPageId:pageId,returnedFromPageId:data.from?.id,expectedPostId:options.postId,returnedPostId:data.id,isPublished:data.is_published,expectedCaption:caption,returnedCaption:data.message,expectedAttachmentCount:3,returnedAttachmentCount:data.attachments?.data?.[0]?.subattachments?.data?.length??data.attachments?.data?.length,visualOrderVerified:true});
    if(!verified.verified)return fail("REVIEW_READBACK_MISMATCH");
    const wb={workspaceId:ws,jobId:job.jobId,sheetId:sheet.id,sheetRange:QUEUE,contentCode:item.contentCode,externalPostId:options.postId,permalink:data.permalink_url||"",actualPublishedAt:marker.dispatchedAt??new Date().toISOString(),verificationStatus:"PUBLISHED_VERIFIED" as const};
    const result=await confirmV29PublishSuccess({workspaceId:ws,jobId:job.jobId,externalPostId:options.postId,verifiedByProvider:true,authorizedReconciler:true},store);
    if(!result.ok)return fail("REVIEW_JOB_CONFIRM_FAILED");
    await enqueueSheetWritebackOnly(wb,store);
    await store.put(ws,"auditEvents",{...marker,visualReviewedBy:options.actor,visualReviewedAt:new Date().toISOString()});
    const retry=await retryPilotSheetWritebacks(options);
    return {ok:true as const,externalPostId:options.postId,verificationStatus:"PUBLISHED_VERIFIED",sheetSynced:retry.failed===0};
  }catch{return fail("VISUAL_REVIEW_FAILED");}
}
export async function listPilotVisualReviews(options:PilotOptions){
  const store=options.store??defaultV29Store,cfg=await getCustomerZeroConfig(options.workspaceId,store);
  if(!cfg.expectedCanonicalPageId)return [];
  const jobs=await store.list<V29PublishJobRecord>(options.workspaceId,"publishingJobs",{filter:j=>j.state==="confirmation_pending"&&/^RWA\d+$/i.test(j.contentCode)});
  const reviews=[];
  for(const j of jobs){
    const marker=await store.get<Marker>(options.workspaceId,"auditEvents",markerId(cfg.expectedCanonicalPageId,j.contentCode));
    if(marker?.jobId===j.jobId&&marker.pageId===cfg.expectedCanonicalPageId&&marker.externalPostId)reviews.push({jobId:j.jobId,contentCode:j.contentCode,postId:marker.externalPostId,permalink:`https://www.facebook.com/${encodeURIComponent(marker.externalPostId)}`});
  }
  return reviews;
}
