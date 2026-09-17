# B2 Luyện Thi

Ứng dụng PWA tĩnh, mobile-first, sử dụng bộ 600 câu trong `On-thi-gplx-hang-b2-2023.pdf` làm nguồn dữ liệu.

## Chạy local
```bash
python -m http.server 8080
```
Mở `http://localhost:8080`.

## Cấu trúc
- `data/questions.json`: 600 câu + đáp án + provenance.
- `assets/source-questions/`: ảnh câu hỏi trực tiếp từ PDF, đã bỏ vùng giải thích và trung hòa dấu chọn đáp án.
- `assets/question-images/`: ảnh minh họa tách bổ sung (nếu cần).
- `app.js`: luyện tập, đề luyện 35 câu, câu sai, bookmark, tiến độ localStorage.

## Data quality
PDF nguồn là image-only. Text JSON được OCR từ source và có cờ chất lượng; ảnh source-question là lớp hiển thị trung thành với tài liệu. Answer key lấy từ dấu chọn trong PDF, với 6 trường hợp biên trang được đối chiếu thủ công.
