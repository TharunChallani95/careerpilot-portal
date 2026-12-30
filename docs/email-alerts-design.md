# Email job-alert integration design

Scope: only explicitly authorised job-alert messages. No mailbox migration,
no credentials in Git, minimum permissions, twice-daily processing.
Extract title/company/location/description/original URL/source/posted date.
Dedupe by canonical URL + requisition ID. Recruitment-update classification
needs separate authorisation. Human reviews before applying; no auto-apply.
