# Audit 600: root cause và trạng thái chất lượng hiện tại

**Không thể xác nhận độ chính xác 100% ở thời điểm này.** Technical validation pass chỉ kiểm tra schema/tệp; không thay thế đối chiếu nội dung với tài liệu chính thức.

## Snapshot và provenance

- Dataset local: 600 câu, hash SHA-256 `634d7cf383dc05ceffd002d3507ca46313e2b911277c52fb84480094052699fc`. Production snapshot lúc 2026-10-14T13:12:36.020Z: 600 câu, ID duy nhất 600; hash JSON chuẩn hóa `43f857f56d5c5d3e104199e22761d5dbd5c43157395e1ddf83dbdbe28afacaa5`. Header cache `max-age=3600`, Age `không có`. Snapshot có thể đang chịu cache tối đa 1 giờ.
- Hiện có 9 khác biệt theo trường trên 5 ID giữa local và endpoint; 5 ID ảnh hưởng học liệu; 0 ID chỉ metadata. Xem CSV chi tiết. Các thay đổi local chưa được deploy.
- PDF khai báo `On-thi-gplx-hang-b2-2023.pdf` phiên bản 2023 không có trong repo; 600 ảnh crop đang lưu.
- Validator pass là kiểm tra cấu trúc/assets, không chứng minh đáp án/câu chữ đúng 100%.

## Crop review nhóm tranh chấp

Đã đối chiếu trực quan 51 ID có cờ tranh chấp cũ: 50 marker khớp correctIndex, gồm một câu được xác định qua ảnh có số câu in đúng nhưng sai tên file; còn câu 516 chưa xác minh vì crop q516 hiển thị câu 515 và q515.webp chỉ 224 bytes. Hash từng crop, answer index và trạng thái được ghi trong [source-crop-answer-review-600.json](./source-crop-answer-review-600.json). Audit script chỉ gỡ cờ cũ khi hash crop và answer text/index vẫn khớp.

## Kết quả unique theo ID

| Chỉ số | Số câu |
|---|---:|
| Lỗi câu chữ/phương án theo heuristic hiện tại | 0 |
| Tranh chấp đáp án chưa giải quyết | 1 |
| Đáp án đã đối chiếu trực quan trên crop trong nhóm tranh chấp | 50 |
| Drift production ảnh hưởng học liệu | 5 |
| Chỉ chưa được đối chiếu đầy đủ với PDF/nguồn chính thức | 600 |
| Giải thích còn thiếu | 164 |
| Vấn đề crop/ảnh nguồn | 1 |

Các nhóm có thể giao nhau. Chi tiết số đếm, hash và endpoint headers ở [audit-600-unique-status-counts.json](./audit-600-unique-status-counts.json).

## Kết luận và việc còn lại

1. Trong nhóm tranh chấp cũ, 50 đáp án khớp marker crop; câu 516 còn thiếu crop đúng ID. 0 lỗi đáp án được xác nhận không đồng nghĩa mọi đáp án đều đúng.
2. Không thể đánh dấu 600/600 chính xác khi thiếu PDF nguồn và chỉ mới đối chiếu trực quan một nhóm con. Cần PDF nguồn đúng phiên bản, ánh xạ câu/crop nhất quán, và review câu hỏi, toàn bộ options, đáp án và hình minh họa cho đủ 600 ID.
3. Bộ 600 câu CSGT 2025 là phiên bản/thời kỳ khác với dataset B2 2023; không thay trộn vào dataset này nếu chưa quyết định chuyển bộ sản phẩm.
4. Snapshot external MinhMVP thiếu version/commit và mapping đáng tin; không được dùng làm đáp án chuẩn.
5. Sau khi chọn đúng nguồn chuẩn và hoàn tất review, chạy `npm run audit:600`, `npm run validate`, `npm run build`, `npm test`. Không deploy trong bước này.
