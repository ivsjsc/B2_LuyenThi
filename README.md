# B2 Luyện Thi - Ứng Dụng Ôn Luyện GPLX B2 (Production-Ready)

Ứng dụng web/PWA tĩnh, mobile-first, hiệu năng cao phục vụ ôn thi lý thuyết giấy phép lái xe ô tô hạng B2 từ bộ 600 câu hỏi nguồn được chuẩn hóa 100%.

- **Production URL:** [https://b2-driver.web.app](https://b2-driver.web.app)
- **Firebase Project:** `wms-byivs` (Hosting site: `b2-driver`)
- **Repository:** [https://github.com/ivsjsc/B2_LuyenThi](https://github.com/ivsjsc/B2_LuyenThi)

---

## 1. Kiến Trúc Dự Án & Single Source of Truth

Dự án áp dụng mô hình **Single Source of Truth** nghiêm ngặt:
- **Canonical Source (Thư mục gốc `/`):** Toàn bộ mã nguồn và dataset gốc được quản lý tại root:
  - `index.html`, `app.js`, `styles.css`: Giao diện và logic ứng dụng SPA.
  - `manifest.webmanifest`, `sw.js`: PWA manifest và Service Worker cache versioning.
  - `data/questions.json`: Dataset 600 câu hỏi chuẩn hóa kèm metadata provenance và visual mapping.
  - `data/manifest.json`: Metadata tổng thể về bộ câu hỏi, xuất xứ và trạng thái kiểm định.
  - `assets/question-images/`: 321 hình ảnh minh họa sạch (biển báo, sa hình, ký hiệu táp-lô, dụng cụ) không chứa đáp án hay radio button.
  - `assets/source-questions/`: 600 ảnh chụp trích xuất trực tiếp từ PDF nguồn dùng để đối chứng / audit.
- **Deploy Artifacts (`public/`):**
  - Thư mục `public/` là output được sinh tự động bởi lệnh build (`npm run build`).
  - Tuyệt đối không chỉnh sửa thủ công file trong `public/`.
  - Checksum SHA-256 của `data/questions.json` và `public/data/questions.json` được kiểm tra bắt buộc phải byte-equivalent.

---

## 2. Nguồn Dữ Liệu & Data Provenance

- **Tài liệu nguồn:** `On-thi-gplx-hang-b2-2023.pdf` (phiên bản tài liệu nguồn 2023).
- **Trạng thái xác thực:** bộ dữ liệu có 600 câu và 600 ảnh crop lưu trong repository, nhưng PDF nguồn không có trong checkout nên không thể xác nhận độc lập độ chính xác 100%. Trong lần rà soát gần nhất, 50 đáp án thuộc nhóm tranh chấp cũ đã được đối chiếu trực quan với dấu chọn trên crop; câu 516 vẫn chưa xác minh được do lệch ánh xạ crop. Xem `data/manifest.json` và `reports/source-crop-answer-review-600.json` để biết phạm vi và bằng chứng.
- **Quy chuẩn hiển thị:**
  - Giao diện bài thi hiển thị: **Nội dung câu hỏi + Ảnh minh họa sạch (visual) + Các phương án lựa chọn**.
  - Không sử dụng ảnh chụp nguyên trang PDF (chứa sẵn đáp án đúng) làm hình ảnh câu hỏi trong lúc làm bài.
  - Người dùng có thể mở ảnh crop nguồn được lưu trong ứng dụng để tham khảo; crop không thay thế PDF gốc khi cần xác nhận provenance.
- **Tuyên bố pháp lý & phạm vi:**
  - Ứng dụng dựa trên bộ câu hỏi nguồn năm 2023; không tự gắn nhãn "bộ đề thi chính thức hiện hành" khi chưa có văn bản chính thức của cơ quan quản lý.
  - Chế độ "Đề luyện 35 câu" là đề ngẫu nhiên phục vụ kiểm tra kiến thức tổng hợp.

---

## 3. Cài Đặt & Phát Triển Cục Bộ (Local Development)

Yêu cầu môi trường: **Node.js >= 20** (hoặc bất kỳ static web server nào).

### Khởi chạy môi trường phát triển:
```bash
# Cài đặt (nếu có bổ sung dependencies)
npm install

# Khởi chạy server tĩnh trên thư mục public hoặc root
npx serve public -p 8080
# Hoặc bằng Python:
python -m http.server 8080 -d public
```
Truy cập ứng dụng tại: `http://localhost:8080`.

---

## 4. Các Lệnh Kiểm Tra & Build (Command Gates)

Trước khi commit và deploy, luôn chạy đầy đủ các lệnh kiểm tra:

### 1. Kiểm tra chất lượng dữ liệu (Data Validation Gate):
```bash
npm run validate
```
Kiểm tra 600 câu hỏi, đảm bảo 0 lỗi P0, đúng 321 câu cần ảnh, không có liên kết ảnh gãy, không có ký tự rác OCR. Báo cáo chi tiết xuất tại `reports/data-validation.md`.

### 2. Chạy bộ unit tests:
```bash
npm test
```
Kiểm tra logic `Map<id, question>`, thuật toán sinh đề thi 35 câu ngẫu nhiên không trùng lặp, logic chấm điểm, khôi phục LocalStorage v2 và tính đồng nhất của bản build `public/`.

### 3. Build & Đồng bộ sang thư mục `public/`:
```bash
npm run build
```
Đồng bộ deterministic toàn bộ file từ root sang `public/`, dọn dẹp các file cũ không còn tồn tại và đối chiếu checksum SHA-256.

---

## 5. Triển Khai Lên Firebase Hosting (Deployment)

File `firebase.json` đã cấu hình predeploy hook tự động build trước khi deploy:

```bash
# Đăng nhập Firebase (nếu chưa đăng nhập)
firebase login

# Deploy trực tiếp lên site b2-driver thuộc project wms-byivs
firebase deploy --only hosting
```

---

## 6. Tính Năng Chính Của Ứng Dụng

1. **Luyện tập 600 câu:**
   - Học toàn bộ 600 câu hoặc theo từng chuyên đề: Lý thuyết (1-304), Biển báo & Vạch kẻ đường (305-486), Sa hình & Tình huống (487-600).
   - Ôn riêng các câu làm sai hoặc câu đã đánh dấu (bookmark).
   - Ô nhảy nhanh đến câu số N.
2. **Đề luyện 35 câu:**
   - Thuật toán bốc ngẫu nhiên 35 câu không trùng lặp.
   - Lưu snapshot đề thi trong LocalStorage, refresh trang không làm đổi đề.
   - Bảng Palette 35 câu trực quan; nộp bài có modal xác nhận in-app.
   - Chế độ xem lại chi tiết bài làm kèm đáp án đúng và giải thích.
3. **Trực quan hóa hình ảnh (Visuals):**
   - 321 câu hỏi có hình ảnh hiển thị ảnh minh họa sắc nét, bấm vào để phóng to (Lightbox).
4. **Mobile-First & PWA:**
   - Giao diện tối ưu từ màn hình nhỏ 320px, 375px, 390px, 414px đến tablet/desktop.
   - Hỗ trợ safe-area cho thiết bị có tai thỏ / thanh điều hướng ảo.
   - Hỗ trợ cài đặt lên màn hình chính (Add to Home Screen), hoạt động offline mượt mà với Service Worker v2.
5. **Sao lưu & Khôi phục dữ liệu:**
   - Xuất tiến độ học tập ra file JSON để chuyển sang thiết bị khác.
   - Nhập/khôi phục tiến độ từ file JSON.
   - Đặt lại tiến độ có modal xác nhận an toàn.

---

## 7. Quy Trình Cập Nhật Bộ Câu Hỏi Mới Sau Này

Khi có bộ câu hỏi mới từ cơ quan chức năng:
1. Cập nhật file `data/questions.json` tại thư mục gốc với các trường chuẩn hóa:
   `id`, `number`, `question`, `options`, `correctIndex`, `explanation`, `visual`, `requiresVisual`, `visualType`, `source`.
2. Bổ sung các file ảnh minh họa mới vào `assets/question-images/` và ảnh đối chiếu vào `assets/source-questions/`.
3. Chạy `npm run validate` để kiểm tra toàn vẹn dữ liệu.
4. Chạy `npm test` để xác nhận logic không bị ảnh hưởng.
5. Chạy `npm run build` để đồng bộ ra `public/`.
6. Deploy lên Firebase Hosting với `firebase deploy --only hosting`.

## 8. Kiểm định có thể chạy lại (Audit 600)

```bash
npm run audit:600
npm run audit:600 -- --question=515
```

Lệnh sinh `reports/audit-600-summary.md`, `audit-600-details.json`, `audit-600-failures.csv` và `audit-600-evidence.md`. Exit code khác 0 báo lỗi cấu trúc/nội dung nghiêm trọng; các câu chưa có bằng chứng nguồn độc lập vẫn được gắn `NEEDS_MANUAL_REVIEW`, không tính là PASS. Script không sửa dataset. PDF nguồn cần được cung cấp trong repo để thực hiện đối chiếu ảnh/PDF độc lập; ảnh crop và kết quả OCR cũ chỉ là tham chiếu, không được coi là xác nhận của người kiểm định.
