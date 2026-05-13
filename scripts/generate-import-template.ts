import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const outputDir = path.join(process.cwd(), "templates");
const outputPath = path.join(outputDir, "ITAM_Import_Template.xlsx");

const dropdowns = {
  assetStatus: [
    "READY_DISPATCH",
    "ACTIVE",
    "CLIENT_ASSIGNED",
    "REPAIR_PENDING",
    "AT_REPAIR",
    "HOLD",
    "LOST",
    "SOLD",
    "DECOMMISSIONED"
  ],
  repairStatus: ["OPEN", "IN_PROGRESS", "COMPLETED", "CANNOT_REPAIR"],
  dispositionType: ["SALE", "SCRAP"],
  returnCondition: ["GOOD", "DAMAGED", "INCOMPLETE"],
  clients: ["AMD_OFFICE", "TESSELL", "JUPITOR", "KINECTIVE", "ALTER_DOMAS"],
  departments: ["TAG", "TECH", "HR", "ADM", "CE", "DIR"],
  locations: ["PUNE", "BANGALORE", "MUMBAI", "USA", "CANADA", "DUBAI"],
  vendors: ["ZEN", "RENEW_BUYBACK", "DELL_DIRECT", "HP_PARTNER"]
};

const workbookSpec = {
  readme: [
    ["ITAM Studio Import Template"],
    [""],
    ["Purpose", "Use this workbook to prepare laptop asset, invoice, repair, and disposition data for ITAM Studio imports."],
    [
      "How to fill",
      "Fill one row per laptop in Laptop_Assets. Use the supporting sheets only when invoice, repair, or disposition data exists for that laptop."
    ],
    [
      "Required fields",
      "Laptop_Assets requires Client, Asset Status, and at least one of Laptop No, Laptop ID, or Serial Number. Employee ID is required when status is ACTIVE or CLIENT_ASSIGNED."
    ],
    [
      "Allowed asset statuses",
      dropdowns.assetStatus.join(", ")
    ],
    [
      "Date format",
      "Use YYYY-MM-DD for all date columns. Example: 2026-05-10"
    ],
    [
      "Upload instructions",
      "Save as .xlsx and upload from Import Data > Download Import Template / Select File. Review the preview before commit."
    ],
    [
      "Examples",
      "See the sample rows already included in Laptop_Assets, Invoices, Repairs, and Dispositions."
    ],
    [
      "Validation tips",
      "Avoid duplicate Laptop ID values in the same workbook. Use canonical client, department, location, and vendor values from Dropdown_Values where possible."
    ]
  ],
  sheets: [
    {
      name: "Laptop_Assets",
      headers: [
        "Client",
        "Laptop No",
        "Laptop ID",
        "Serial Number",
        "Asset Tag",
        "Brand",
        "Model",
        "Processor",
        "RAM",
        "Storage",
        "Purchase Year",
        "Warranty Start Date",
        "Warranty End Date",
        "Asset Status",
        "Source / From",
        "Station / Location",
        "Department",
        "Employee ID",
        "Employee Name",
        "Employee Email",
        "Employee Phone",
        "Issue Date",
        "Accessories",
        "Monitor Details",
        "Remarks"
      ],
      sampleRows: [
        [
          "AMD_OFFICE",
          "L/AMD-3001",
          "AMD-SN-3001",
          "PF4A1234",
          "AT-3001",
          "Dell",
          "Latitude 7440",
          "Intel Core i7-1365U",
          "16GB",
          "512GB SSD",
          "2025",
          "2025-04-01",
          "2028-03-31",
          "ACTIVE",
          "Vendor Batch / AMD Office",
          "PUNE",
          "TAG",
          "AMD-EMP-3001",
          "Nikhil Joshi",
          "nikhil.joshi@example.com",
          "9876543210",
          "2026-05-10",
          "bag, charger, mouse",
          "Dell 24 inch / MON-1001",
          "Assigned to field engineer"
        ],
        [
          "TESSELL",
          "L/TES-3002",
          "TES-SN-3002",
          "PF4B5678",
          "AT-3002",
          "Lenovo",
          "ThinkPad T14",
          "Intel Core i5-1345U",
          "16GB",
          "512GB SSD",
          "2024",
          "2024-07-01",
          "2027-06-30",
          "READY_DISPATCH",
          "Warehouse / Tessell",
          "MUMBAI",
          "CE",
          "",
          "",
          "",
          "",
          "",
          "charger",
          "",
          "Ready for onboarding stock"
        ]
      ],
      validations: {
        Client: "clients",
        "Asset Status": "assetStatus",
        "Station / Location": "locations",
        Department: "departments"
      },
      comments: {
        Client: "Required. Use a client code from Dropdown_Values.",
        "Laptop No": "Required if Laptop ID and Serial Number are blank.",
        "Laptop ID": "Preferred unique hardware identifier used for deduplication.",
        "Serial Number": "Optional secondary identifier when Laptop ID is unavailable.",
        "Asset Status": "Required. Use canonical ITAM status values only.",
        "Employee ID": "Required when Asset Status is ACTIVE or CLIENT_ASSIGNED.",
        "Issue Date": "Use YYYY-MM-DD. Leave blank for inventory that is not assigned."
      }
    },
    {
      name: "Invoices",
      headers: [
        "Laptop ID",
        "Invoice Number",
        "Vendor Name",
        "Invoice Date",
        "Basic Amount",
        "GST Amount",
        "Other Charges",
        "Total Bill Amount",
        "Paid Amount",
        "Payment Date",
        "Remarks"
      ],
      sampleRows: [
        [
          "AMD-SN-3001",
          "INV-AMD-3001",
          "DELL_DIRECT",
          "2025-04-02",
          "62500",
          "11250",
          "500",
          "74250",
          "74250",
          "2025-04-10",
          "Paid in full"
        ]
      ],
      validations: {
        "Vendor Name": "vendors"
      },
      comments: {
        "Laptop ID": "Required. Must match the Laptop ID in Laptop_Assets.",
        "Invoice Date": "Use YYYY-MM-DD.",
        "Payment Date": "Use YYYY-MM-DD."
      }
    },
    {
      name: "Repairs",
      headers: [
        "Laptop ID",
        "Vendor Name",
        "Issue Description",
        "Repair Status",
        "Dispatch Date",
        "Expected Return Date",
        "Actual Return Date",
        "Repair Cost",
        "Parts Replaced",
        "Remarks"
      ],
      sampleRows: [
        [
          "AMD-SN-3001",
          "ZEN",
          "Keyboard not working",
          "OPEN",
          "2026-05-12",
          "2026-05-18",
          "",
          "2500",
          "Keyboard assembly",
          "Sent to Zen for diagnosis"
        ]
      ],
      validations: {
        "Vendor Name": "vendors",
        "Repair Status": "repairStatus"
      },
      comments: {
        "Laptop ID": "Required. Must match the Laptop ID in Laptop_Assets.",
        "Repair Status": "Use one of the allowed repair lifecycle values.",
        "Dispatch Date": "Use YYYY-MM-DD."
      }
    },
    {
      name: "Dispositions",
      headers: [
        "Laptop ID",
        "Disposition Type",
        "Disposition Date",
        "Buyer / Scrap Vendor",
        "Sale Amount",
        "Approval Reference",
        "Remarks"
      ],
      sampleRows: [
        [
          "TES-SN-3002",
          "SALE",
          "2026-06-15",
          "RENEW_BUYBACK",
          "18500",
          "APP-2026-009",
          "Approved employee buyback"
        ]
      ],
      validations: {
        "Disposition Type": "dispositionType",
        "Buyer / Scrap Vendor": "vendors"
      },
      comments: {
        "Laptop ID": "Required. Must match the Laptop ID in Laptop_Assets.",
        "Disposition Type": "Required. Use SALE or SCRAP.",
        "Disposition Date": "Use YYYY-MM-DD."
      }
    }
  ]
};

const pythonScript = `
import json
import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

spec_path = Path(sys.argv[1])
output_path = Path(sys.argv[2])
spec = json.loads(spec_path.read_text(encoding="utf-8"))

wb = Workbook()
default_sheet = wb.active
wb.remove(default_sheet)

header_fill = PatternFill(fill_type="solid", fgColor="1F4E78")
header_font = Font(color="FFFFFF", bold=True)
required_fill = PatternFill(fill_type="solid", fgColor="C00000")
section_fill = PatternFill(fill_type="solid", fgColor="D9EAF7")
thin = Side(style="thin", color="D9D9D9")
border = Border(left=thin, right=thin, top=thin, bottom=thin)

dropdown_ws = wb.create_sheet("Dropdown_Values")
dropdown_headers = [
    ("A", "Asset Status", spec["dropdowns"]["assetStatus"]),
    ("B", "Repair Status", spec["dropdowns"]["repairStatus"]),
    ("C", "Disposition Type", spec["dropdowns"]["dispositionType"]),
    ("D", "Return Condition", spec["dropdowns"]["returnCondition"]),
    ("E", "Client Examples", spec["dropdowns"]["clients"]),
    ("F", "Department Examples", spec["dropdowns"]["departments"]),
    ("G", "Location Examples", spec["dropdowns"]["locations"]),
    ("H", "Vendor Examples", spec["dropdowns"]["vendors"]),
]

for column_letter, header, values in dropdown_headers:
    cell = dropdown_ws[f"{column_letter}1"]
    cell.value = header
    cell.fill = header_fill
    cell.font = header_font
    cell.alignment = Alignment(horizontal="center", vertical="center")
    for index, value in enumerate(values, start=2):
        dropdown_ws[f"{column_letter}{index}"] = value
    dropdown_ws.column_dimensions[column_letter].width = max(len(header) + 4, 22)

readme_ws = wb.create_sheet("README")
readme_ws.freeze_panes = "A2"
readme_ws["A1"] = "ITAM Studio Import Template"
readme_ws["A1"].font = Font(size=16, bold=True)
readme_ws["A1"].fill = section_fill
readme_ws.merge_cells("A1:B1")

for row_index, row in enumerate(spec["readme"][2:], start=3):
    readme_ws[f"A{row_index}"] = row[0]
    readme_ws[f"B{row_index}"] = row[1]
    readme_ws[f"A{row_index}"].font = Font(bold=True)
    readme_ws[f"A{row_index}"].fill = section_fill
    readme_ws[f"A{row_index}"].border = border
    readme_ws[f"B{row_index}"].border = border
    readme_ws[f"A{row_index}"].alignment = Alignment(vertical="top", wrap_text=True)
    readme_ws[f"B{row_index}"].alignment = Alignment(vertical="top", wrap_text=True)

readme_ws.column_dimensions["A"].width = 24
readme_ws.column_dimensions["B"].width = 110

validation_columns = {
    "assetStatus": "A",
    "repairStatus": "B",
    "dispositionType": "C",
    "returnCondition": "D",
    "clients": "E",
    "departments": "F",
    "locations": "G",
    "vendors": "H",
}

for sheet in spec["sheets"]:
    ws = wb.create_sheet(sheet["name"])
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{chr(64 + len(sheet['headers']))}1"

    for column_index, header in enumerate(sheet["headers"], start=1):
        cell = ws.cell(row=1, column=column_index, value=header)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border
        if header in sheet.get("comments", {}):
            cell.comment = Comment(sheet["comments"][header], "ITAM Studio")

    for sample_row in sheet["sampleRows"]:
        ws.append(sample_row)

    for row in ws.iter_rows(min_row=2, max_row=ws.max_row, min_col=1, max_col=ws.max_column):
        for cell in row:
            cell.border = border
            cell.alignment = Alignment(vertical="top", wrap_text=True)

    for header_name, dropdown_key in sheet.get("validations", {}).items():
        column_index = sheet["headers"].index(header_name) + 1
        column_letter = ws.cell(row=1, column=column_index).column_letter
        dropdown_column = validation_columns[dropdown_key]
        item_count = len(spec["dropdowns"][dropdown_key])
        formula = f"=Dropdown_Values!$\{dropdown_column}$2:$\{dropdown_column}$\{item_count + 1}"
        validation = DataValidation(type="list", formula1=formula, allow_blank=True)
        validation.prompt = f"Choose a value from Dropdown_Values for {header_name}."
        validation.error = f"Use one of the allowed values for {header_name}."
        ws.add_data_validation(validation)
        validation.add(f"{column_letter}2:{column_letter}500")

    required_headers = set(sheet.get("comments", {}).keys())
    for header_name in required_headers:
        column_index = sheet["headers"].index(header_name) + 1
        ws.cell(row=1, column=column_index).fill = required_fill

    for column_cells in ws.columns:
        max_length = 0
        column_letter = column_cells[0].column_letter
        for cell in column_cells:
            value = "" if cell.value is None else str(cell.value)
            max_length = max(max_length, len(value))
        ws.column_dimensions[column_letter].width = min(max(max_length + 3, 14), 32)

output_path.parent.mkdir(parents=True, exist_ok=True)
wb.save(output_path)
`;

function resolvePythonBinary() {
  const candidates = [
    process.env.PYTHON_BIN,
    path.join(
      process.env.USERPROFILE ?? "",
      ".cache",
      "codex-runtimes",
      "codex-primary-runtime",
      "dependencies",
      "python",
      "python.exe"
    ),
    "python"
  ].filter((value): value is string => Boolean(value));

  for (const candidate of candidates) {
    if (!candidate.includes(path.sep) || existsSync(candidate)) {
      return candidate;
    }
  }

  return "python";
}

async function main() {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "itam-template-"));
  const specPath = path.join(tempDir, "template-spec.json");
  const scriptPath = path.join(tempDir, "generate_template.py");

  try {
    await mkdir(outputDir, { recursive: true });
    await writeFile(specPath, JSON.stringify({ dropdowns, ...workbookSpec }, null, 2), "utf8");
    await writeFile(scriptPath, pythonScript, "utf8");

    execFileSync(resolvePythonBinary(), [scriptPath, specPath, outputPath], {
      stdio: "inherit"
    });

    console.log(`Import template generated at ${outputPath}`);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error("[GENERATE_IMPORT_TEMPLATE_FAILED]", error);
  process.exitCode = 1;
});
