import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { google } from 'googleapis';

export async function POST(request: Request) {
  try {
    const headersList = await headers();
    const headersOrgId = headersList.get('x-organization-id');
      const organizationId = headersOrgId;

    const body = await request.json();
    const { moduleName, data } = body;

    if (!organizationId) {
       return NextResponse.json({ success: false, message: 'Missing organization context.' }, { status: 400 });
    }

    if (!data || !Array.isArray(data)) {
       return NextResponse.json({ success: false, message: "Invalid export payload data." }, { status: 400 });
    }

    // Google Sheets Service Account Integration 
    const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'); 
    const targetSpreadsheetId = process.env.GOOGLE_SHEET_ID;

    if (!clientEmail || !privateKey || !targetSpreadsheetId) {
      return NextResponse.json(
        { success: false, message: 'Google Sheets integration is not configured.' },
        { status: 503 }
      );
    }

    const auth = new google.auth.JWT({
      email: clientEmail,
      key: privateKey,
      scopes: ['https://www.googleapis.com/auth/spreadsheets']
    });

    const sheets = google.sheets({ version: 'v4', auth });

    // Convert JSON to 2D Array for Google Sheets
    if (data.length === 0) return NextResponse.json({ success: true });

    const sheetHeaders = Object.keys(data[0]);
    const rows = data.map(obj => sheetHeaders.map(header => String(obj[header])));

    const resource = {
       values: [sheetHeaders, ...rows]
    };

    await sheets.spreadsheets.values.append({
       spreadsheetId: targetSpreadsheetId,
       range: `${moduleName}!A1`,
       valueInputOption: 'RAW',
       requestBody: resource,
    });

    return NextResponse.json({
       success: true,
       message: "Export formally synchronized to Google Drive via Secure Service Account.",
       sheetUrl: `https://docs.google.com/spreadsheets/d/${targetSpreadsheetId}/edit`
    });

  } catch (error: any) {
    console.error("Google Sheets Export Error:", error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
