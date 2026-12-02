# 0.4.15
- Attachment disk cache by account, folder, UID and Message-ID; small files cached during MIME parsing. Cold misses still fetch entire MIME. Cleanup on folder connection; limits approximate, not hard quotas. Files are stored unencrypted in OS profile (restricted permissions where supported).
- Incremental sent PDF discovery (4 messages per cycle) and deduplication by invoice identity/revision/message ID. Includes shared Sales sent folder, not only one manager. Poppler required; failed scans retried after one hour. No OCR.
- Restored archiveSent IPC allowlist.
- Semantic green highlights, consistent contrast and stationary account switch; weak organization labels recognized for DaData enrichment when enabled.
- Syntax and sample invoice parser checked; no live IMAP or Electron GUI test.
