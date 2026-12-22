import type { ContactLead, FanpageAccount, ScheduledPost } from "../types/app";

export interface SheetsSyncResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  sheetTitle: string;
  updatedRows: number;
}

function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  return trimmed;
}

export async function syncWorkspaceToGoogleSheets(params: {
  accessToken: string;
  mode: "crm" | "analytics";
  existingSpreadsheetInput?: string;
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  contacts: ContactLead[];
}): Promise<SheetsSyncResult> {
  const { accessToken, mode, existingSpreadsheetInput, fanpages, posts, contacts } = params;
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  };

  const rows: (string | number)[][] =
    mode === "crm"
      ? [
          ["Họ và tên", "Số điện thoại", "Tỉnh / Thành phố", "Sở thích / Ngành", "Nguồn hội nhóm", "Trạng thái", "Trí nhớ tương tác AI"],
          ...contacts.map((c) => [
            c.fullName,
            c.phone,
            c.city,
            c.interest,
            c.sourceGroup,
            c.friendStatus,
            c.lastInteractionSummary,
          ]),
        ]
      : [
          ["Fanpage / Kênh", "Nền tảng", "Handle", "Followers", "Lượt xem / ngày", "Tương tác (%)", "Điểm Anti-Ban (%)", "Kéo view chéo"],
          ...fanpages.map((p) => [
            p.name,
            p.platform,
            p.handle,
            p.followers,
            p.dailyViews,
            p.engagementRate,
            p.safetyScore,
            p.crossShareEnabled ? "Bật" : "Tắt",
          ]),
          [],
          ["Lịch đăng bài", "Kênh đích", "Khung giờ", "Trạng thái", "Dự kiến Reach"],
          ...posts.map((post) => [
            post.title,
            post.targetPage,
            post.scheduledAt,
            post.status,
            post.estimatedReach,
          ]),
        ];

  let spreadsheetId = existingSpreadsheetInput ? extractSpreadsheetId(existingSpreadsheetInput) : "";
  let sheetTitle = mode === "crm" ? "SocialFlow_CRM" : "SocialFlow_Report";
  let spreadsheetUrl = "";

  if (!spreadsheetId) {
    const createRes = await fetch("https://sheets.googleapis.com/v4/spreadsheets", {
      method: "POST",
      headers,
      body: JSON.stringify({
        properties: {
          title:
            mode === "crm"
              ? `SocialFlow CRM Leads — ${new Date().toLocaleDateString("vi-VN")}`
              : `SocialFlow Analytics Report — ${new Date().toLocaleDateString("vi-VN")}`,
        },
        sheets: [{ properties: { title: sheetTitle } }],
      }),
    });

    const created = (await createRes.json()) as {
      spreadsheetId?: string;
      spreadsheetUrl?: string;
      sheets?: { properties?: { title?: string } }[];
      error?: { message?: string };
    };
    if (!createRes.ok || !created.spreadsheetId) {
      throw new Error(created.error?.message || "Không thể tạo bảng tính Google Sheets mới.");
    }
    spreadsheetId = created.spreadsheetId;
    spreadsheetUrl =
      created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
    sheetTitle = created.sheets?.[0]?.properties?.title || sheetTitle;
  } else {
    // Always fetch real spreadsheet metadata first instead of hardcoding "Sheet1"
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetUrl,sheets.properties.title`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    const meta = (await metaRes.json()) as {
      spreadsheetUrl?: string;
      sheets?: { properties?: { title?: string } }[];
      error?: { message?: string };
    };
    if (!metaRes.ok) {
      throw new Error(
        meta.error?.message || "Không thể đọc thông tin bảng tính đích. Vui lòng kiểm tra ID/URL.",
      );
    }
    sheetTitle = meta.sheets?.[0]?.properties?.title || "Sheet1";
    spreadsheetUrl =
      meta.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
  }

  const range = `'${sheetTitle.replace(/'/g, "''")}'!A1`;
  const updateRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: "PUT",
      headers,
      body: JSON.stringify({ values: rows }),
    },
  );
  const updateData = (await updateRes.json()) as {
    updatedRows?: number;
    error?: { message?: string };
  };
  if (!updateRes.ok) {
    throw new Error(updateData.error?.message || "Ghi dữ liệu vào Google Sheets thất bại.");
  }

  return {
    spreadsheetId,
    spreadsheetUrl,
    sheetTitle,
    updatedRows: updateData.updatedRows || rows.length,
  };
}
