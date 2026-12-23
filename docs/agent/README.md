# Ngữ cảnh cho agent

Mỗi phiên chỉ cần [quy tắc chung](../../AGENTS.md) và [bàn giao](PROGRESS.md).
Chọn thêm tài liệu theo công việc.

| Cần biết | Đọc |
| --- | --- |
| Đang làm dở gì, đã thử đến đâu | [PROGRESS.md](PROGRESS.md) |
| File nào xử lý việc này | [REPO_MAP.md](REPO_MAP.md) |
| Chạy và kiểm tra thế nào | [COMMANDS.md](COMMANDS.md) |
| Dữ liệu nào đã xác minh | [DATA_POLICY.md](DATA_POLICY.md) |

## Bật tự động trong Codex

Mở repo trong Codex. Trong CLI dùng `/hooks`, hoặc vào **Settings → Hooks**
trong ứng dụng. Xem [cấu hình](../../.codex/hooks.json) và [script](../../scripts/agent_context.py)
rồi xác nhận tin cậy ba hook của dự án. Mở phiên mới để kiểm tra.
[Codex yêu cầu duyệt hook mới hoặc đã đổi](https://developers.openai.com/codex/hooks/#review-and-trust-hooks).

- `SessionStart` đưa bản bàn giao vào phiên mới, phiên tiếp tục hoặc sau khi
  rút gọn ngữ cảnh. Không cần đọc lại cùng nội dung.
- `UserPromptSubmit` lưu dấu vết từ tên, kích thước, quyền và thời gian sửa
  file dưới dạng mã băm cục bộ trong thư mục Git. Bỏ qua file ngoài Git
  bị ignore. Không lưu prompt hay nội dung hội thoại.
- `Stop` so sánh với đầu lượt. Nếu có thay đổi mà bản bàn giao vẫn y nguyên,
  Codex được nhắc tiếp tục một lần để tự viết và kiểm tra. Script không tự
  suy diễn kết quả test, không ghi đè Markdown hay tạo commit.

Hook có thể nhận cả thay đổi từ trình soạn thảo khác hoặc bỏ sót thay đổi
giữ nguyên metadata. Lượt bị hủy có thể chưa tới `Stop`. Vì vậy agent vẫn
ghi ngay sau từng mốc theo [AGENTS.md](../../AGENTS.md), kể cả khi hook
chưa được duyệt. Với công cụ không đọc AGENTS.md, yêu cầu nó đọc file đó
khi bắt đầu. Nếu phiên bị ngắt, đối chiếu Git với bàn giao trước khi tiếp tục.

## Giữ bàn giao gọn

Thay nội dung dưới bốn đề mục hiện có. Giữ việc đang dở, bỏ chi tiết cũ đã
giải quyết. Dùng `git log -p -- docs/agent/PROGRESS.md` khi cần xem các phiên
đã commit. Chạy `python3 scripts/check_repository_docs.py` từ gốc repo.
