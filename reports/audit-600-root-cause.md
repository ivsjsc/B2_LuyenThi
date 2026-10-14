# Audit 600: root cause và bàn giao

## Phạm vi và trạng thái bằng chứng

**Kết luận audit: INCOMPLETE.** Tái sinh báo cáo bằng node scripts/build-audit-600-handoff.mjs sau khi kiểm tra local dataset và endpoint. Script [audit-600.mjs](../scripts/audit-600.mjs) đọc local dataset, legacy audit JSON và production endpoint. Nó kiểm tra cấu trúc / heuristic; không mở ảnh crop để so sánh nội dung, không có PDF nguồn và không xác lập bộ câu hỏi chính thức hiện hành.

- Local: 600 record, ID duy nhất 600; production: 600 record, ID duy nhất 600, toàn dải 1–600 có. Snapshot endpoint lấy lúc 2026-10-14T13:01:28.119Z, SHA-256 trên JSON chuẩn hóa: `063c5ac84efa71effb4801ccaf7fc5263ad0a6c4b546f1e07a680aceaab2d196`. Header cache: Cache-Control=max-age=3600, Age=không có, ETag="87fb37c00c5d5282ebc5cef44266c6a20f3efed4e33618279b32491440a3bd0f-br", Last-Modified=Wed, 14 Oct 2026 12:20:08 GMT. Không có cơ chế bypass cache có thể chứng minh; request gửi `cache-control: no-cache` nhưng CDN có thể bỏ qua.
- Trong lần làm việc, SHA-256 local ban đầu quan sát được là 75cd3732ec0841655e1d0e819cf5b1572c6a65c604f65ebddf60dc83f6915240; khi quality gate chạy, data/questions.json đã có thay đổi so với bản đầu phiên và hash mới là b574af3f11712dec68f8b5fc740beae789b7942edd4ca0584effefd7d73f756c. Handoff generator không ghi dataset; tôi giữ nguyên trạng thái hiện tại. Drift CSV tính theo bytes local cuối cùng này, nên con số cũ 102 không thể coi là cùng snapshot.
- Manifest khai báo On-thi-gplx-hang-b2-2023.pdf phiên bản 2023; PDF hiện không có trong repository. Có 600 crop theo đường dẫn; file crop là bằng chứng có thể kiểm tra, không tự chứng minh đã được con người đối chiếu.
- Các report legacy không ghi digest của dataset. Báo cáo audit details tại 2026-10-14T12:54:16.393Z không thể được ràng buộc chắc chắn với bytes dataset hiện tại; đánh dấu **STALE_OR_UNVERIFIED**.

## Logic audit và nguyên nhân NEEDS_MANUAL_REVIEW

Script tạo trạng thái chỉ từ lỗi cấu trúc nghiêm trọng / lỗi nội dung MAJOR / thiếu hoặc lỗi visual; mọi trường hợp khác đều nhận `NEEDS_MANUAL_REVIEW`, không có nhánh gán `PASS`. Do đó 600/600 manual review là hệ quả thiết kế: chưa có đối chiếu trực tiếp nguồn, không có nghĩa 600 câu đều lỗi. Cùng lúc, summary đếm cross-cutting issue sets có thể giao nhau, không phải các bucket loại trừ nhau.

CSV legacy có các cột `id,status,issueTypes,details,sourceCrop,sourcePage`; JSON chi tiết có `generatedAt,summary,questions[]`, mỗi câu có `source,question,options,correctIndex,explanation,illustration,production,priorAnswerAudit,issues[]`. `answerErrorQuestions: 0` nghĩa không có issue loại ANSWER với severity khác REVIEW theo heuristic. Nó **không** khẳng định đáp án đúng. `answerDisputeQuestions: 51` là 51 ID có cờ EVIDENCE_CONFLICT hoặc ANSWER/REVIEW từ audit cũ.

### Trạng thái unique theo ID

| Nhóm/loại cờ | Unique ID | Diễn giải |
|---|---:|---|
| FAIL (cấu trúc MAJOR/CRITICAL hoặc nội dung MAJOR) | 3 | Tập con có lỗi theo heuristic, gồm cả content flags |
| NEEDS_MANUAL_REVIEW | 597 | Chưa được PASS; chủ yếu thiếu xác minh trực tiếp |
| PASS | 0 | Không có nhánh PASS trong script này |
| Content flags | 3 | ID 12, 61, 64; heuristic OCR/duplicate/quality flag |
| Evidence conflict / answer dispute | 51 | Dấu hiệu xung đột cũ, chưa giải quyết bằng nguồn có thẩm quyền |
| Production drift IDs (mọi field) | 600 | So sánh JSON.stringify theo mọi key |
| Drift ảnh hưởng trực tiếp nội dung học | 405 | question/options/correctIndex/explanation/visual fields |
| Drift chỉ metadata | 195 | Chỉ metadata/provenance, không đổi nội dung học trong nhóm này |
| Image flags | 515 | ID 515; crop nguồn 515 chỉ 224 bytes |
| Chưa được xác minh độc lập | 600 | 0/600 đối chiếu hoàn chỉnh trong lần audit này |

Đếm theo loại không cộng thành tổng vì một ID có thể thuộc nhiều loại. File [audit-600-unique-status-counts.json](./audit-600-unique-status-counts.json) lưu cả unique count theo trạng thái, issue type và severity.

## Production drift

Script cũ dùng so sánh mọi trường; vì thế `quality` hoặc `audit` có thể làm một câu bị tính drift dù học liệu giống nhau. CSV mới có một dòng cho mỗi cặp ID/trường khác nhau và phân loại: `DIRECT_LEARNING` (question/options/correctIndex/explanation), `VISUAL_LEARNING` (visual/requiresVisual/visualType), `PROVENANCE_OR_METADATA`, `STRUCTURAL_OR_OTHER_METADATA`. Xem [audit-600-production-drift.csv](./audit-600-production-drift.csv); giá trị lưu nguyên dạng JSON, không thay nội dung.

Endpoint trả JSON array; 600 ID đầy đủ, không trùng, đối chiếu được từng local ID. Một snapshot không chứng minh cache freshness lâu dài.

## 51 answer dispute và nguồn ngoài

Danh sách đầy đủ trong [audit-600-answer-disputes.csv](./audit-600-answer-disputes.csv). Nguồn tham chiếu của các report cũ gồm OCR/source-marker cũ và snapshot MinhMVP. Snapshot external được script fetcher khai báo URL raw GitHub nhưng JSON không lưu fetch timestamp, commit SHA, release/version hay checksum upstream. File có 599 record (ID cao nhất 600 nhưng thiếu một ID; có thể ID bị thiếu giữa dải), fields `id/category/cn/q/opts/ans/tip/crit`; `ans` được biểu diễn như số lựa chọn 1-based. Đây là nguồn cộng đồng ngoài, không phải tài liệu chính thức đã xác thực. Không dùng để chốt đáp án.

## Chi tiết câu được yêu cầu

- **12:** crop q012 tồn tại (12,722 bytes). Local options có OCR artefact `Cảý 1 vàý2`; cờ CONTENT từ pattern corruption. Production khác ở `options` và `quality`. Answer audit cũ ghi `source-marker-auto` nhưng không có PDF/crop visual adjudication trong lần chạy này. Đây là cờ lỗi nội dung có bằng chứng text-level; correct answer chưa được xác nhận độc lập.
- **64:** crop q064 tồn tại (33,520 bytes). Hai option đầu trùng nhau và text bị cắt đầu (`tô ...`); cờ duplicate option, production khác `options`, `correctIndex`, `quality`; audit cũ cũng có prior duplicate-options flag. Đáp án mâu thuẫn/khó adjudicate do option bị hỏng; không chọn bên nào làm chuẩn.
- **3 content flag IDs:** 12, 61, 64. Đây là phát hiện heuristic đã xác định trong dữ liệu, chưa thay thế xác minh đối chiếu PDF.
- **Image:** ID 515; report post-fix ghi source crop 224 bytes, cần xem lại ảnh gốc/crop.

## Độ tin cậy báo cáo cũ

`full-audit.json`, `post-fix-audit.json`, `audit-deep-findings.json`, `option-mismatch.json`, `ocr-raw-600.json`, `source-answer-audit-600.json` không có fingerprint dataset để đối chiếu với bản hiện tại. Một số có timestamp, một số không. Vì vậy tất cả kết quả lịch sử được dùng như lead để điều tra và gắn **STALE_OR_UNVERIFIED**, không xem là xác nhận hiện trạng. Audit details hiện tại cũng thiếu dataset digest được ghi cùng lúc sinh; report mới ở đây lưu digest hiện tại và endpoint snapshot.

## Kết luận và bước tiếp theo

1. **Lỗi nội dung được xác định:** 3 ID theo heuristic của report audit cũ: 12, 61, 64. Đây là finding theo payload lúc đó; dataset local đã thay đổi trong lúc thực hiện bàn giao, nên cần tái chạy detector trên snapshot cuối trước khi kết luận hiện trạng.
2. **Xung đột đáp án chưa giải quyết:** 51 ID theo cờ legacy; giá trị từ nguồn ngoài chỉ dùng khi question text khớp chính xác và vẫn không phải nguồn chính thức.
3. **Production drift ảnh hưởng nội dung học:** 405 unique ID (gồm nội dung text/answer và/hoặc trường visual). Drift tổng là 600, trong đó 195 ID chỉ metadata.
4. **Chỉ chưa được xác minh:** 600/600 chưa được audit này đối chiếu độc lập với PDF/nguồn chính thức. Con số này bao gồm cả các câu có cờ vấn đề; các nhóm giao nhau.
5. Để xác minh toàn bộ: đưa vào repository PDF nguồn đúng phiên bản 2023 cùng metadata trang/phiên bản; thực hiện review trực quan có người xác nhận question, toàn bộ options, answer marker/correctIndex, explanation và visual của từng ID; resolve dispute theo tài liệu nguồn có thẩm quyền. Để xác nhận bộ hiện hành, cần tài liệu chính thức hiện hành và ngày hiệu lực. Cần cập nhật generator để ghi SHA-256 dataset/PDF, upstream commit/version và mapping ID vào mỗi report để tránh stale ambiguity.

**Không PASS:** không có bằng chứng truy nguyên cho 600/600 lần đối chiếu đầy đủ; không sửa nội dung, đáp án hay production trong tác vụ này.
