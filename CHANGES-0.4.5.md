# SalesDesk 0.4.5
- Native text editing context menus, Russian/English spellcheck where supported.
- Explicit opening sets Seen; background reads remain read-only. Answered after SMTP success; Forwarded where supported. Flagged via message context menu. Single-message drag/drop with confirmation and server MOVE capability required.
- HTML text fallback, local extraction from named DOCX/XLS/XLSX requisites attachments on opening. Invoice recipient matching, preliminary region, contact name, basic requisites and KPP. No automatic AI calls.
- IMAP error listener and periodic refresh; no automatic SMTP retry. Credential decryption errors retain settings; database errors preserve file.
- Limitations: no IDLE, bulk drag, historical attachment backfill, DOC/PDF requisites extraction, document storage, full conflict review or database key recovery. Existing Windows workflow retained. Runtime not tested here.
