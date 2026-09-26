# RRHH Dashboard Design

This design adds a dedicated, read-only Human Resources (RRHH) role and an analytics-oriented dashboard for approved shift replacements. RRHH users can inspect, filter, and export approved replacement data globally, while coordinators remain the only actors allowed to assign the RRHH role and approve replacement workflows.

## Decision Summary

| Area | Decision |
| --- | --- |
| User role | Add `RRHH` as a distinct role. |
| Role assignment | Only guard coordinators can assign the RRHH role. |
| RRHH scope | Global visibility across all approved/confirmed replacements. |
| Permissions | Read-only dashboard plus filtered Excel export. No create, approve, reject, edit, or delete actions. |
| Dashboard direction | Option 3: analytics/reporting dashboard with prominent statistics and a full-width worklist. |
| Metrics behavior | KPI panels and reports recalculate from the active filters. |
| Excel export | RRHH export uses the same format as the coordinator export and respects active filters. |
| Logo | Both coordinator and RRHH Excel exports include a compact Sanatorio Juncal logo in the header. |

## User Flow

1. A coordinator assigns the `RRHH` role to a user.
2. The RRHH user logs in and sees only the HR dashboard entry point.
3. The RRHH user opens the dashboard, applies filters, reviews metrics, inspects the full-width worklist, and exports the filtered result to Excel.
4. The Excel file includes the compact institutional logo, report title, applied filters, and the replacement table in the coordinator export format.

## Dashboard Layout

The selected visual direction is **Option 3: Reporte estadístico** from the brainstorming visual companion.

Visual companion artifact:

- `.superpowers/brainstorm/manual-20260627-rrhh-dashboard/content/index.html`

The screen should be organized as follows:

1. **Header**
   - Title: `Panel RRHH`.
   - Short description explaining that the view shows approved replacements according to active filters.

2. **Filters**
   - Specialty.
   - Invoice condition: invoices / does not invoice / all.
   - Date range: from / to.

3. **Statistical panels**
   - Prominent KPI cards above the worklist.
   - Values recalculate when filters change.

4. **Visual reports**
   - Compact chart area before the worklist.
   - Recommended first reports:
     - Bar chart by specialty.
     - Invoice vs non-invoice distribution.

5. **Full-width worklist**
   - Occupies the available page width.
   - Uses rows, not cards.
   - Optimized for audit, filtering, and export.

## Initial Metrics

These metrics are approved for the first version:

| Metric | Definition |
| --- | --- |
| Total approved replacements | Count of approved/confirmed replacements in the active filter set. |
| Approved requests rate | Approved requests divided by registered replacement requests in the active filter set. |
| Most frequent reason | Absence/replacement reason with the highest occurrence count. |
| Highest-demand specialty | Specialty with the highest approved replacement count. |
| Invoice distribution | Count and percentage of replacements that invoice vs do not invoice. |
| Covered hours | Sum of approved coverage hours. |
| Average hours per replacement | Covered hours divided by approved replacement count. |

### Absenteeism Naming Constraint

Do **not** label the first version as true `% absenteeism` without qualification.

The stronger statistical denominator would be total expected guard shifts, but the project does not have guard schedule/grid data yet. Until that exists, the dashboard should label the current metric as something like:

- `% de solicitudes aprobadas sobre solicitudes registradas`, or
- `Tasa de reemplazos aprobados sobre solicitudes`.

True absenteeism based on total expected guard shifts is deferred to a later guard-grid phase.

## Worklist Columns

The RRHH worklist should show:

- Requester.
- Replacement / coverage person.
- Specialty.
- Reason.
- Date and weekday.
- Requested time range.
- Covered time range.
- Invoice condition.
- Approving coordinator.
- Approved/confirmed state.

The worklist must remain full-width and row-based.

## Excel Export

The RRHH export must:

- Respect active filters: specialty, invoice condition, and date range.
- Match the coordinator export format.
- Include the same relevant columns as the worklist.
- Include a compact Sanatorio Juncal logo in the header.
- Show report title and applied filters before the table.

The coordinator export should also be updated to include the compact logo for consistency.

### Logo Source

The logo URL was verified during planning:

- `http://www.sjuncal.com.ar/imagenes/top.png`

Implementation should prefer saving the logo as a local/static project asset instead of fetching it from the remote URL during every export. This keeps Excel generation deterministic if the website changes or becomes unavailable.

## Access Control Rules

- `RRHH` users can access only the RRHH dashboard area.
- `RRHH` users cannot access coordinator actions.
- `RRHH` users cannot mutate replacements.
- Coordinators can assign the `RRHH` role.
- Non-coordinators cannot assign `RRHH`.
- Unauthenticated users are redirected according to the existing session rules.

## Data Rules

- The dashboard reads approved/confirmed replacements globally.
- Metrics and charts derive from the same filtered dataset shown in the worklist.
- The export derives from the same filtered dataset shown on screen.
- No metric should be fabricated if the required source data does not exist.

## UI/UX Requirements

- Use the analytics-heavy Option 3 direction while preserving operational clarity.
- Prioritize accessible contrast and readable typography.
- Use charts as summaries, not decoration.
- Keep the worklist full-width and easy to scan.
- Keep the primary action clear: export filtered data to Excel.
- Avoid misleading statistical labels.

## Out of Scope for This Phase

- True absenteeism over total expected guard shifts.
- Guard schedule/grid creation.
- Mutation workflows for RRHH.
- Advanced drill-down analytics.
- Chained reports beyond the first specialty and invoice-condition summaries.

## Acceptance Criteria

- [ ] A coordinator can assign `RRHH` to a user.
- [ ] A non-coordinator cannot assign `RRHH`.
- [ ] An RRHH user can access the RRHH dashboard.
- [ ] An RRHH user sees global approved/confirmed replacements.
- [ ] An RRHH user cannot perform coordinator mutations.
- [ ] Filters update metrics, reports, worklist rows, and export data consistently.
- [ ] The worklist is full-width and row-based.
- [ ] The RRHH Excel export matches the coordinator export format.
- [ ] Both coordinator and RRHH exports include the compact Sanatorio Juncal logo.
- [ ] The current approved-request metric is not mislabeled as true absenteeism.

## Next Step

Create an implementation plan with small TDD-first tasks covering roles, permissions, data queries, metrics, UI, Excel export, and verification.
