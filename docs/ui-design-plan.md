# Library Management System — UI Design Plan

## 1. Aesthetic Direction
Grounded in physical municipal and academic library artifacts—catalog drawers, call-number spine labels, and stamped date-due slips—rather than generic SaaS styling.

## 2. Named Color Palette (5 Hex Colors)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| **Index Card Ivory** | `#F6F4EE` | Primary archival paper background surface |
| **Archival Ink** | `#182026` | Primary typography and crisp `1px` structural borders |
| **Buckram Binding Green** | `#1B4332` | Primary action buttons, active navigation indicators, focus rings |
| **Date-Stamp Crimson** | `#A4161A` | Overdue dates, unpaid fines, and lost copy status |
| **Call-Number Brass** | `#B07D2B` | Reservation holds and ready-for-pickup badges |

## 3. Typography
- **Headings & Book Titles:** `Newsreader` (semi-bold, serif)
- **UI Controls & Body Text:** `Plus Jakarta Sans` (400, 500, 600; line length constrained for readability)
- **Call Numbers, ISBNs & Date Stamps:** `JetBrains Mono`

## 4. Signature Element & Accessible Status Badges
- **Signature Element:** The **Due-Date Slip & Spine Call-Number Badge**, giving librarians instant scannability at the circulation desk.
- **Accessible Status Badges:** Every copy status combines color + icon + text:
  - `[● Available]` (Buckram Green)
  - `[↗ On Loan]` (Archival Ink)
  - `[⚑ Held]` (Call-Number Brass)
  - `[✕ Lost]` (Date-Stamp Crimson)
- Respects `prefers-reduced-motion` and maintains high contrast with visible keyboard focus rings.

## 5. Wireframes

### Staff Circulation Desk (Issue & Return in Seconds)
```text
+-----------------------------------------------------------------------------------+
| [LMS] Alexandria Municipal Library      Desk: Issue & Return | Catalog | Members  |
+---------------------------------------+-------------------------------------------+
| ISSUE A COPY                          | QUICK RETURN                              |
|                                       |                                           |
| Member ID or Email                    | Copy ID or Shelf Label                    |
| [ omar.farouk@example.com       ] [v] | [ Copy #2 — Designing Data-Intensive    ] |
|   Status: Active (Expires 2027-09-01) |                                           |
|   Active Loans: 5 / 5 (Limit Reached) | Loaned to: Nadia Hassan                   |
|                                       | Due Date:  2026-10-29 (19 DAYS LATE)      |
| Copy ID or ISBN                       | Accrued Fine: 95.00 EGP (Auto-applied)    |
| [ #13 — Intro to Algorithms (CLRS) ]  |                                           |
|   Shelf: [CS-110-D1]  [● Available]   | [ Mark as returned ]                      |
|                                       |                                           |
| Due Date Stamp: 2026-12-01 (14 days)  |-------------------------------------------|
| [ Issue copy ]                        | RECENT DESK ACTIVITY                      |
|                                       | 16:42  Copy #14 returned (On time)      |
|                                       | 16:38  Copy #12 issued to Hossam Zaki     |
+---------------------------------------+-------------------------------------------+
```

### Catalog Search & Member Portal
```text
+-----------------------------------------------------------------------------------+
| [LMS] Library Catalog                      Search | My Loans (2) | My Holds (1)   |
+-----------------------------------------------------------------------------------+
| Find a book by title, author, or ISBN                                             |
| [ Search catalog...                               ] [Category: All v] [x] Avail   |
+-----------------------------------------------------------------------------------+
| CALL NO.    | TITLE & AUTHORS                      | YEAR | AVAILABILITY | ACTION |
|-------------+--------------------------------------+------+--------------+--------|
| [CS-101-A1] | Designing Data-Intensive Appl...     | 2017 | [↗ 0 of 2]   | [Reserve|
|             | Martin Kleppmann                     |      |  All Loaned  |  title]|
|-------------+--------------------------------------+------+--------------+--------|
| [CS-110-D1] | Introduction to Algorithms (CLRS)    | 2022 | [● 2 of 2]   | View   |
|             | Harold Abelson                       |      |  Available   |        |
+-----------------------------------------------------------------------------------+
```
