import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { google } from 'googleapis';

export async function POST(request: Request) {
  try {
    const headersList = await headers();
    const headersOrgId = headersList.get('x-organization-id');
    const organizationId = headersOrgId || 'org_demo';

    const body = await request.json();
    const { moduleName, data } = body;

    if (!data || !Array.isArray(data)) {
       return NextResponse.json({ success: false, message: "Invalid export payload data." }, { status: 400 });
    }

    // Google Sheets Service Account Integration 
    const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'); 
    const targetSpreadsheetId = process.env.GOOGLE_SHEET_ID;

    if (clientEmail && privateKey && targetSpreadsheetId) {
        // ACTUAL REAL INTEGRATION
        const auth = new google.auth.JWT({
          email: clientEmail,
          key: privateKey,
          scopes: ['https://www.googleapis.com/auth/spreadsheets']
        });

        const sheets = google.sheets({ version: 'v4', auth });

        // Convert JSON to 2D Array for Google Sheets
        if (data.length === 0) return NextResponse.json({ success: true });
        
        const headers = Object.keys(data[0]);
        const rows = data.map(obj => headers.map(header => String(obj[header])));
        
        const resource = {
           values: [headers, ...rows]
        };

        await sheets.spreadsheets.values.append({
           spreadsheetId: targetSpreadsheetId,
           range: `${moduleName}!A1`, // Appends to sheet matching module name
           valueInputOption: 'RAW',
           requestBody: resource,
        });

        return NextResponse.json({ 
           success: true, 
           message: "Export formally synchronized to Google Drive via Secure Service Account.",
           sheetUrl: `https://docs.google.com/spreadsheets/d/${targetSpreadsheetId}/edit`
        });
    }

    console.warn(`[Google Sheets API] Integration simulated. Set GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY, GOOGLE_SHEET_ID in .env`);
    
    // Fallback UI Simulation for Dashboard UX
    await new Promise(resolve => setTimeout(resolve, 800));
    const mockSpreadsheetId = "1aZ_" + Math.random().toString(36).substring(2, 10).toUpperCase() + "_mock_sheet";

    return NextResponse.json({ 
       success: true, 
       message: "Export simulated successfully. Connect API Keys for real egress.",
       sheetId: mockSpreadsheetId,
       sheetUrl: `https://docs.google.com/spreadsheets/d/${mockSpreadsheetId}/edit`
    });

  } catch (error: any) {
    console.error("Google Sheets Export Error:", error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
