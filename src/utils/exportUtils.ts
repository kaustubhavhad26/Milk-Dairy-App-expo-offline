import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Alert } from "react-native";

interface PDFOptions {
  title: string;
  content: string;
  farmName?: string;
  farmerName?: string;
  additionalInfo?: string;
}

export const generateEliteDairymenPDF = async (options: PDFOptions) => {
  const {
    title,
    content,
    farmName = "Jai Malhar Farm",
    farmerName = "Suraj Shinde",
    additionalInfo = "",
  } = options;

  // Load and convert logo to base64
  const logoBase64 = async () => {
    const asset = Asset.fromModule(require("../../assets/images/ed-logo.png"));
    await asset.downloadAsync();
    const base64 = await FileSystem.readAsStringAsync(
      asset.localUri || asset.uri,
      {
        encoding: FileSystem.EncodingType.Base64,
      },
    );
    return `data:image/png;base64,${base64}`;
  };
  // let logoBase64 = "";
  // try {
  //   const logoAsset = Asset.fromModule(
  //     require("../../assets/images/ed-logo.png"),
  //   );
  //   await logoAsset.downloadAsync();

  //   const uri = logoAsset.localUri || logoAsset.uri;
  //   if (uri) {
  //     const base64 = await FileSystem.readAsStringAsync(uri, {
  //       encoding: "base64",
  //     });
  //     // Detect file extension for MIME type
  //     const isPng = uri.toLowerCase().endsWith(".png");
  //     logoBase64 = `data:image/${isPng ? "png" : "jpeg"};base64,${base64}`;
  //   } else {
  //     console.warn("Logo asset URI not found");
  //   }
  // } catch (error) {
  //   console.warn("Failed to load logo:", error);
  //   // Fallback to text logo if image fails
  // }

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { 
            font-family: 'Segoe UI', Arial, sans-serif; 
            margin: 0;
            padding: 0;
            min-height: 100vh;
            display: flex;
            flex-direction: column;
          }
          
          .page-container {
            flex: 1;
            display: flex;
            flex-direction: column;
            min-height: 100vh;
          }
          
          /* Header Section */
          .header {
            background: linear-gradient(135deg, #2563EB 0%, #1d4ed8 100%);
            color: white;
            padding: 20px;
            box-shadow: 0 4px 15px rgba(37, 99, 235, 0.3);
          }
          
          .farm-details {
            margin-bottom: 10px;
          }
          
          .farm-name {
            font-size: 18px;
            font-weight: 700;
            margin-bottom: 5px;
          }
          
          .farmer-name {
            font-size: 16px;
            font-weight: 500;
            opacity: 0.95;
          }
          
          .report-title {
            font-size: 24px;
            font-weight: 800;
            text-align: center;
            margin-top: 15px;
          }
          
          /* Content Section */
          .content {
            flex: 1;
            padding: 30px;
            background: white;
          }
          
          .generated-info {
            text-align: center;
            color: #6b7280;
            font-size: 12px;
            margin-bottom: 25px;
            padding: 10px;
            background: #f9fafb;
            border-radius: 6px;
          }
          
          /* Tables */
          table { 
            width: 100%; 
            border-collapse: collapse; 
            margin: 15px 0; 
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          }
          
          th, td { 
            border: 1px solid #e5e7eb; 
            padding: 12px; 
            text-align: center; 
            font-size: 11px;
          }
          
          th { 
            background: linear-gradient(135deg, #2563EB 0%, #1d4ed8 100%);
            color: white; 
            font-weight: 600;
            text-transform: uppercase;
            font-size: 10px;
            letter-spacing: 0.5px;
          }
          
          tbody tr:nth-child(even) {
            background-color: #f8fafc;
          }
          
          tbody tr:hover {
            background-color: #f1f5f9;
          }
          
          /* Summary boxes */
          .summary-box {
            background: linear-gradient(90deg, #eff6ff 0%, #dbeafe 100%);
            padding: 20px;
            border-radius: 12px;
            margin-bottom: 25px;
            text-align: center;
            border: 2px solid #bfdbfe;
          }
          
          .summary-box h3 {
            margin: 0 0 12px 0;
            color: #1e40af;
            font-size: 16px;
            font-weight: 600;
          }
          
          .summary-box .value {
            font-size: 36px;
            font-weight: 800;
            color: #2563EB;
            text-shadow: 0 2px 4px rgba(37, 99, 235, 0.1);
          }
          
          /* Footer Section */
          .footer {
            margin-top: auto;
            background: white;
            padding: 25px;
            text-align: center;
            border-top: 3px solid #2563EB;
          }
          
          .elite-logo {
            font-size: 20px;
            font-weight: 800;
            color: #2563EB;
            margin-bottom: 12px;
            text-shadow: 0 2px 4px rgba(37, 99, 235, 0.1);
            display: flex;
            justify-content: center;
            align-items: center;
          }
          
          .elite-logo img {
            height: 120px; /* Increased from 60px */
            width: auto;
            max-width: 100%;
            object-fit: contain;
            // background: transparent; /* Ensures logo background is transparent */
            filter: drop-shadow(0 2px 4px rgba(37, 99, 235, 0.2));
            display: block;
            margin: 0 auto;
          }
          
          .contact-info {
            display: flex;
            justify-content: center;
            gap: 30px;
            margin-bottom: 10px;
            flex-wrap: wrap;
          }
          
          .contact-item {
            color: #4b5563;
            font-size: 11px;
            font-weight: 500;
          }
          
          .footer-note {
            color: #9ca3af;
            font-size: 10px;
            font-style: italic;
            margin-top: 10px;
          }
          
          /* Responsive adjustments */
          @media print {
            .page-container {
              min-height: auto;
            }
            body {
              -webkit-print-color-adjust: exact;
            }
          }
        </style>
      </head>
      <body>
        <div class="page-container">
          <!-- Header -->
          <div class="header">
            <div class="farm-details">
              <div class="farm-name">Farm Name: ${farmName}</div>
              <div class="farmer-name">Farmer Name: ${farmerName}</div>
            </div>
            <div class="report-title">${title}</div>
          </div>
          
          <!-- Content -->
          <div class="content">
            <div class="generated-info">
              🕒 Generated on ${new Date().toLocaleString()} ${additionalInfo ? `| ${additionalInfo}` : ""}
            </div>
            
            ${content}
          </div>
          
          <!-- Footer -->
          <div class="footer">
            <div class="elite-logo">
              <img src="${logoBase64}"  />
            </div>
            <div class="contact-info">
              <div class="contact-item">📧 Mail: theerth.ellitedairymen@gmail.com</div>
              <div class="contact-item">🌐 Website: Edmilk.com</div>
              <div class="contact-item">📱 Mob: +91 9113272088</div>
            </div>
            <div class="footer-note">
              Comprehensive dairy management solutions for modern farmers
            </div>
          </div>
        </div>
      </body>
    </html>
  `;

  try {
    const { uri } = await Print.printToFileAsync({
      html: htmlContent,
      base64: false,
    });

    await Sharing.shareAsync(uri, {
      mimeType: "application/pdf",
      dialogTitle: `Share ${title}`,
      UTI: "com.adobe.pdf",
    });
  } catch (error) {
    console.error("PDF export error:", error);
    Alert.alert("Error", "Failed to export PDF");
    throw error;
  }
};
