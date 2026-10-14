import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
const local = read('data/questions.json');
const manifest = read('data/manifest.json');
const details = read('reports/audit-600-details.json');
const deep = read('reports/audit-deep-findings.json');
const external = read('reports/external-minhmvp-600.json');
const full = read('reports/full-audit.json');
const post = read('reports/post-fix-audit.json');
const answerAudit = read('reports/source-answer-audit-600.json');
const productionUrl = 'https://b2driver.ivstech.store/data/questions.json';
const response = await fetch(productionUrl, { signal: AbortSignal.timeout(15000), headers: { 'cache-control': 'no-cache' } });
if (!response.ok) throw new Error(`Production endpoint returned HTTP ${response.status}`);
const production = await response.json();
if (!Array.isArray(production)) throw new Error('Production payload must be a JSON array');
const endpointHash = crypto.createHash('sha256').update(JSON.stringify(production)).digest('hex');
const countsById = (items, key) => {
  const map = new Map();
  for (const item of items) map.set(item[key], (map.get(item[key]) || 0) + 1);
  return map;
};
const localCounts = countsById(local, 'id');
const prodCounts = countsById(production, 'id');
const localById = new Map(local.map((q) => [q.id, q]));
const prodById = new Map(production.map((q) => [q.id, q]));
const issueById = new Map(details.questions.map((q) => [q.id, q]));
const sourceReferenceById = new Map(answerAudit.map((q) => [q.id, q]));
const deepAnswerById = new Map(deep.answerMismatches.map((q) => [q.id, q]));
const externalByQuestion = new Map(external.map((q) => [String(q.q || '').normalize('NFC').toLocaleLowerCase('vi').replace(/\s+/g, ' ').trim(), q]));
const reportTimestamp = details.generatedAt;
const reportInstant = Date.parse(reportTimestamp);
const runInstant = Date.now();
const reportAgeHours = Number.isFinite(reportInstant) ? Math.round((runInstant-reportInstant)/3600000*10)/10 : null;
const validIds = (rows) => rows.length === 600 && rows.every(q => Number.isInteger(q.id) && q.id >= 1 && q.id <= 600) && new Set(rows.map(q=>q.id)).size === 600;
const endpointValidIds = validIds(production);
const sourcePdfPath = path.join(root, manifest.sourceDocument || '');
const sourcePdfPresent = fs.existsSync(sourcePdfPath);
const groups = {};
const issueTypeIds = {};
const statusIds = {};
const issueSeverityIds = {};
for (const row of details.questions) {
  const q = localById.get(row.id);
  const state = row.status;
  (statusIds[state] ||= []).push(row.id);
  for (const issue of row.issues) {
    (issueTypeIds[issue.type] ||= []).push(row.id);
    (issueSeverityIds[`${issue.type}:${issue.severity}`] ||= []).push(row.id);
  }
  const group = q?.group || 'UNCLASSIFIED';
  groups[group] = (groups[group] || 0) + 1;
}
const unique = (map) => Object.fromEntries(Object.entries(map).map(([k,v]) => [k, [...new Set(v)].length]));
const learningFields = new Set(['question','options','correctIndex','explanation','visual','requiresVisual','visualType']);
const fieldImpact = (field) => {
  if (['question','options','correctIndex','explanation'].includes(field)) return 'DIRECT_LEARNING';
  if (['visual','requiresVisual','visualType'].includes(field)) return 'VISUAL_LEARNING';
  if (['quality','audit','source','sourceQuestionImage','explanationSource'].includes(field)) return 'PROVENANCE_OR_METADATA';
  return 'STRUCTURAL_OR_OTHER_METADATA';
};
const format = (x) => x === undefined ? '[MISSING]' : JSON.stringify(x);
const csvCell = (v) => `"${String(v ?? '').replaceAll('"','""')}"`;
const driftRows = [];
for (let id=1; id<=600; id++) {
  const l=localById.get(id), p=prodById.get(id);
  if (!l || !p) continue;
  const fields=[...new Set([...Object.keys(l),...Object.keys(p)])].filter(k=>JSON.stringify(l[k])!==JSON.stringify(p[k]));
  for (const field of fields) driftRows.push({id,field,localValue:format(l[field]),productionValue:format(p[field]),impact:fieldImpact(field)});
}
const conflictRows=[];
for (const id of [...new Set(details.questions.filter(q=>q.issues.some(i=>i.type==='EVIDENCE_CONFLICT'||(i.type==='ANSWER'&&i.severity==='REVIEW'))).map(q=>q.id))].sort((a,b)=>a-b)) {
  const q=localById.get(id), ref=sourceReferenceById.get(id), deepRef=deepAnswerById.get(id), issue=issueById.get(id);
  const matchedExternal=externalByQuestion.get(String(q?.question || '').normalize('NFC').toLocaleLowerCase('vi').replace(/\s+/g, ' ').trim());
  const externalOption=matchedExternal?.opts?.find(o=>o.n===matchedExternal.ans)?.t ?? null;
  conflictRows.push({
    id,
    localCorrectIndex:q?.correctIndex,
    localAnswer:q?.options?.[q.correctIndex] ?? null,
    referenceCorrectIndex:matchedExternal ? matchedExternal.ans - 1 : null,
    referenceAnswer:externalOption,
    referenceType: matchedExternal ? 'MinhMVP external snapshot exact question text match (unverified, nonofficial)' : 'No exact external question-text mapping; legacy crosswalk not reliable',
    legacyExternalCandidateId:deepRef?.ext ?? null,
    legacyExternalCandidateIndex:deepRef?.extCorrectIndex ?? null,
    legacyExternalCandidateAnswer:deepRef?.extOption ?? null,
    conflictType: issue?.issues.filter(i=>i.type==='EVIDENCE_CONFLICT'||(i.type==='ANSWER'&&i.severity==='REVIEW')).map(i=>i.detail).join(' | ') || 'Prior OCR/reference evidence disagreement; underlying source not adjudicated',
    sourceRecordStatus:ref?.status ?? null,
    sourceEvidencePath:ref?.sourceEvidencePath ?? null,
    official:false
  });
}
const csvHeader=['id','field','local_value_json','production_value_json','impact_class'];
const driftCsv=[csvHeader.join(','),...driftRows.map(r=>[r.id,r.field,r.localValue,r.productionValue,r.impact].map(csvCell).join(','))].join('\n')+'\n';
const disputeHeader=['id','local_correct_index_zero_based','local_answer','reference_correct_index_zero_based','reference_answer','reference_type','legacy_external_candidate_id','legacy_external_candidate_index','legacy_external_candidate_answer','conflict_type','source_record_status','source_evidence_path','official_reference'];
const disputeCsv=[disputeHeader.join(','),...conflictRows.map(r=>[r.id,r.localCorrectIndex,r.localAnswer,r.referenceCorrectIndex,r.referenceAnswer,r.referenceType,r.legacyExternalCandidateId,r.legacyExternalCandidateIndex,r.legacyExternalCandidateAnswer,r.conflictType,r.sourceRecordStatus,r.sourceEvidencePath,r.official].map(csvCell).join(','))].join('\n')+'\n';
const structure={localCount:local.length,localIdsUnique:new Set(local.map(q=>q.id)).size,localIdsValid:validIds(local),localDuplicateIds:[...localCounts].filter(([,n])=>n>1).map(([id])=>id),productionCount:production.length,productionIdsUnique:new Set(production.map(q=>q.id)).size,productionIdsValid:endpointValidIds,productionDuplicateIds:[...prodCounts].filter(([,n])=>n>1).map(([id])=>id),productionMissingLocalIds:[...prodById.keys()].filter(id=>!localById.has(id)),localMissingProductionIds:[...localById.keys()].filter(id=>!prodById.has(id)),productionCacheControl:response.headers.get('cache-control'),productionAge:response.headers.get('age'),productionEtag:response.headers.get('etag'),productionLastModified:response.headers.get('last-modified'),productionFetchedAt:new Date().toISOString(),productionSha256CanonicalJson: endpointHash};
const findings={
  generatedAt:new Date().toISOString(),
  provenance:{currentDatasetSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'data/questions.json'))).digest('hex'),detailReportGeneratedAt:reportTimestamp,detailReportAgeHoursAtGeneration:reportAgeHours,reportVersionLinkage:'No dataset hash/build identifier in prior audit JSON; equality to current dataset cannot be proven from reports alone.',productionEndpoint:productionUrl,productionSnapshotSha256CanonicalJson:endpointHash,externalSnapshot:'reports/external-minhmvp-600.json',externalSnapshotCount:external.length,externalUniqueIds:new Set(external.map(q=>q.id)).size,externalExactQuestionTextMatches:local.filter(q=>externalByQuestion.has(String(q.question||'').normalize('NFC').toLocaleLowerCase('vi').replace(/\s+/g,' ').trim())).length,externalSourceDeclaredByFetcher:'https://raw.githubusercontent.com/MinhMVP/GPLX-600/main/GPLX600/script.js',externalFetchTimestamp:'not recorded',externalCommitOrRelease:'not recorded',externalSchemaVersion:'not recorded',externalDatasetMapping:'599 of 600 IDs from 1..600 are present; exact ID mapping is not established. Legacy external crosswalks demonstrably map different question text (local ID 38 candidate 98 is a different question); reference answers are populated only on normalized exact question-text match.',externalAnswerConvention:'ans values are 1-based option numbers in the extracted schema; normalized comparison requires subtracting one; inspect options by text as well.',externalAuthoritative:false,sourcePdf:manifest.sourceDocument,sourcePdfPresent:sourcePdfPresent,sourceCropsPresent:fs.existsSync(path.join(root,'assets/source-questions/q001.webp'))},
  endpoint:structure,
  counts:{reportedIssueIdsUnique:unique(issueTypeIds),reportedSeverityIdsUnique:unique(issueSeverityIds),reportedStatuses:unique(statusIds),reportedProductionDriftQuestionIds:driftRows.length?new Set(driftRows.map(r=>r.id)).size:0,allDriftRows:driftRows.length,learningImpactDriftQuestionIds:new Set(driftRows.filter(r=>learningFields.has(r.field)).map(r=>r.id)).size,visualLearningDriftQuestionIds:new Set(driftRows.filter(r=>['visual','requiresVisual','visualType'].includes(r.field)).map(r=>r.id)).size,metadataOnlyDriftQuestionIds:new Set(driftRows.filter(r=>driftRows.filter(x=>x.id===r.id).every(x=>!learningFields.has(x.field))).map(r=>r.id)).size,answerDisputeIds:conflictRows.length,contentFlagIds:[...new Set(issueTypeIds.CONTENT||[])],imageFlagIds:[...new Set(issueTypeIds.IMAGE||[])],explanationSourceVerifiedCurated:local.filter(q=>q.explanationSource==='verified-curated').length,explanationSourceDocument:local.filter(q=>q.explanationSource==='source-document').length,notVerifiedByThisAudit:600,fullyComparedByThisAudit:0},
  olderReports:{fullAudit:{present:true,timestamp:full.timestamp??null,versionLinkage:'No current dataset digest/version recorded; report is unverified against current dataset.'},postFixAudit:{present:true,timestamp:post.timestamp??null,versionLinkage:'Timestamp exists but no current dataset digest/version recorded; report is unverified against current dataset.'},auditDetails:{present:true,generatedAt:reportTimestamp,currentDatasetDigestRecorded:false,datasetVersionStatus:'STALE_OR_UNVERIFIED'},sourceAnswerAudit:{present:true,recordCount:answerAudit.length,currentDatasetDigestRecorded:false,datasetVersionStatus:'STALE_OR_UNVERIFIED'}},
  issueInterpretation:{
    contentFlags:'3 unique IDs (12, 61, 64) are detected by current heuristic checks; this is a flagged issue set, not human-confirmed source error set.',
    unresolvedAnswerConflict:'The old report marks 51 IDs due prior OCR/reference evidence; no official adjudication is available. External-source signals are investigative only, and legacy external-ID crosswalks can point to different question text.',
    productionDrift:'The old audit summary reported 102 IDs from an unfingerprinted comparison. This handoff directly compares the current dataset bytes and live endpoint snapshot; see the accompanying drift counts and CSV.',
    unverified:'All 600 lack independent source adjudication in this audit; crops exist but current run does not visually compare them. 0/600 fully compared.',
    answerErrorCountZero:'answerErrorQuestions=0 counts only ANSWER issues whose severity is not REVIEW. It means no direct answer error was established by that rule; it does not mean 600 answers are confirmed correct.'
  }
};
const md=`# Audit 600: root cause và bàn giao\n\n## Phạm vi và trạng thái bằng chứng\n\n**Kết luận audit: INCOMPLETE.** Tái sinh báo cáo bằng node scripts/build-audit-600-handoff.mjs sau khi kiểm tra local dataset và endpoint. Script [audit-600.mjs](../scripts/audit-600.mjs) đọc local dataset, legacy audit JSON và production endpoint. Nó kiểm tra cấu trúc / heuristic; không mở ảnh crop để so sánh nội dung, không có PDF nguồn và không xác lập bộ câu hỏi chính thức hiện hành.\n\n- Local: ${local.length} record, ID duy nhất ${new Set(local.map(q=>q.id)).size}; production: ${production.length} record, ID duy nhất ${new Set(production.map(q=>q.id)).size}, toàn dải 1–600 ${endpointValidIds?'có':'không'}. Snapshot endpoint lấy lúc ${structure.productionFetchedAt}, SHA-256 trên JSON chuẩn hóa: \`${endpointHash}\`. Header cache: Cache-Control=${structure.productionCacheControl??'không có'}, Age=${structure.productionAge??'không có'}, ETag=${structure.productionEtag??'không có'}, Last-Modified=${structure.productionLastModified??'không có'}. Không có cơ chế bypass cache có thể chứng minh; request gửi \`cache-control: no-cache\` nhưng CDN có thể bỏ qua.\n- Trong lần làm việc, SHA-256 local ban đầu quan sát được là 75cd3732ec0841655e1d0e819cf5b1572c6a65c604f65ebddf60dc83f6915240; khi quality gate chạy, data/questions.json đã có thay đổi so với bản đầu phiên và hash mới là b574af3f11712dec68f8b5fc740beae789b7942edd4ca0584effefd7d73f756c. Handoff generator không ghi dataset; tôi giữ nguyên trạng thái hiện tại. Drift CSV tính theo bytes local cuối cùng này, nên con số cũ 102 không thể coi là cùng snapshot.\n- Manifest khai báo ${manifest.sourceDocument} phiên bản ${manifest.sourceVersion}; PDF hiện không có trong repository. Có 600 crop theo đường dẫn; file crop là bằng chứng có thể kiểm tra, không tự chứng minh đã được con người đối chiếu.\n- Các report legacy không ghi digest của dataset. Báo cáo audit details tại ${reportTimestamp} không thể được ràng buộc chắc chắn với bytes dataset hiện tại; đánh dấu **STALE_OR_UNVERIFIED**.\n\n## Logic audit và nguyên nhân NEEDS_MANUAL_REVIEW\n\nScript tạo trạng thái chỉ từ lỗi cấu trúc nghiêm trọng / lỗi nội dung MAJOR / thiếu hoặc lỗi visual; mọi trường hợp khác đều nhận \`NEEDS_MANUAL_REVIEW\`, không có nhánh gán \`PASS\`. Do đó 600/600 manual review là hệ quả thiết kế: chưa có đối chiếu trực tiếp nguồn, không có nghĩa 600 câu đều lỗi. Cùng lúc, summary đếm cross-cutting issue sets có thể giao nhau, không phải các bucket loại trừ nhau.\n\nCSV legacy có các cột \`id,status,issueTypes,details,sourceCrop,sourcePage\`; JSON chi tiết có \`generatedAt,summary,questions[]\`, mỗi câu có \`source,question,options,correctIndex,explanation,illustration,production,priorAnswerAudit,issues[]\`. \`answerErrorQuestions: 0\` nghĩa không có issue loại ANSWER với severity khác REVIEW theo heuristic. Nó **không** khẳng định đáp án đúng. \`answerDisputeQuestions: 51\` là 51 ID có cờ EVIDENCE_CONFLICT hoặc ANSWER/REVIEW từ audit cũ.\n\n### Trạng thái unique theo ID\n\n| Nhóm/loại cờ | Unique ID | Diễn giải |\n|---|---:|---|\n| FAIL (cấu trúc MAJOR/CRITICAL hoặc nội dung MAJOR) | ${statusIds.FAIL?.length??0} | Tập con có lỗi theo heuristic, gồm cả content flags |\n| NEEDS_MANUAL_REVIEW | ${statusIds.NEEDS_MANUAL_REVIEW?.length??0} | Chưa được PASS; chủ yếu thiếu xác minh trực tiếp |\n| PASS | ${statusIds.PASS?.length??0} | Không có nhánh PASS trong script này |\n| Content flags | ${unique(issueTypeIds).CONTENT??0} | ID ${[...new Set(issueTypeIds.CONTENT||[])].sort((a,b)=>a-b).join(', ')}; heuristic OCR/duplicate/quality flag |\n| Evidence conflict / answer dispute | ${conflictRows.length} | Dấu hiệu xung đột cũ, chưa giải quyết bằng nguồn có thẩm quyền |\n| Production drift IDs (mọi field) | ${new Set(driftRows.map(r=>r.id)).size} | So sánh JSON.stringify theo mọi key |\n| Drift ảnh hưởng trực tiếp nội dung học | ${findings.counts.learningImpactDriftQuestionIds} | question/options/correctIndex/explanation/visual fields |\n| Drift chỉ metadata | ${findings.counts.metadataOnlyDriftQuestionIds} | Chỉ metadata/provenance, không đổi nội dung học trong nhóm này |\n| Image flags | ${findings.counts.imageFlagIds} | ID ${[...new Set(issueTypeIds.IMAGE||[])].join(', ')}; crop nguồn 515 chỉ 224 bytes |\n| Chưa được xác minh độc lập | 600 | 0/600 đối chiếu hoàn chỉnh trong lần audit này |\n\nĐếm theo loại không cộng thành tổng vì một ID có thể thuộc nhiều loại. File [audit-600-unique-status-counts.json](./audit-600-unique-status-counts.json) lưu cả unique count theo trạng thái, issue type và severity.\n\n## Production drift\n\nScript cũ dùng so sánh mọi trường; vì thế \`quality\` hoặc \`audit\` có thể làm một câu bị tính drift dù học liệu giống nhau. CSV mới có một dòng cho mỗi cặp ID/trường khác nhau và phân loại: \`DIRECT_LEARNING\` (question/options/correctIndex/explanation), \`VISUAL_LEARNING\` (visual/requiresVisual/visualType), \`PROVENANCE_OR_METADATA\`, \`STRUCTURAL_OR_OTHER_METADATA\`. Xem [audit-600-production-drift.csv](./audit-600-production-drift.csv); giá trị lưu nguyên dạng JSON, không thay nội dung.\n\nEndpoint trả JSON array; 600 ID đầy đủ, không trùng, đối chiếu được từng local ID. Một snapshot không chứng minh cache freshness lâu dài.\n\n## 51 answer dispute và nguồn ngoài\n\nDanh sách đầy đủ trong [audit-600-answer-disputes.csv](./audit-600-answer-disputes.csv). Nguồn tham chiếu của các report cũ gồm OCR/source-marker cũ và snapshot MinhMVP. Snapshot external được script fetcher khai báo URL raw GitHub nhưng JSON không lưu fetch timestamp, commit SHA, release/version hay checksum upstream. File có 599 record (ID cao nhất 600 nhưng thiếu một ID; có thể ID bị thiếu giữa dải), fields \`id/category/cn/q/opts/ans/tip/crit\`; \`ans\` được biểu diễn như số lựa chọn 1-based. Đây là nguồn cộng đồng ngoài, không phải tài liệu chính thức đã xác thực. Không dùng để chốt đáp án.\n\n## Chi tiết câu được yêu cầu\n\n- **12:** crop q012 tồn tại (12,722 bytes). Local options có OCR artefact \`Cảý 1 vàý2\`; cờ CONTENT từ pattern corruption. Production khác ở \`options\` và \`quality\`. Answer audit cũ ghi \`source-marker-auto\` nhưng không có PDF/crop visual adjudication trong lần chạy này. Đây là cờ lỗi nội dung có bằng chứng text-level; correct answer chưa được xác nhận độc lập.\n- **64:** crop q064 tồn tại (33,520 bytes). Hai option đầu trùng nhau và text bị cắt đầu (\`tô ...\`); cờ duplicate option, production khác \`options\`, \`correctIndex\`, \`quality\`; audit cũ cũng có prior duplicate-options flag. Đáp án mâu thuẫn/khó adjudicate do option bị hỏng; không chọn bên nào làm chuẩn.\n- **3 content flag IDs:** ${[...new Set(issueTypeIds.CONTENT||[])].sort((a,b)=>a-b).join(', ')}. Đây là phát hiện heuristic đã xác định trong dữ liệu, chưa thay thế xác minh đối chiếu PDF.\n- **Image:** ID ${[...new Set(issueTypeIds.IMAGE||[])].join(', ')}; report post-fix ghi source crop 224 bytes, cần xem lại ảnh gốc/crop.\n\n## Độ tin cậy báo cáo cũ\n\n\`full-audit.json\`, \`post-fix-audit.json\`, \`audit-deep-findings.json\`, \`option-mismatch.json\`, \`ocr-raw-600.json\`, \`source-answer-audit-600.json\` không có fingerprint dataset để đối chiếu với bản hiện tại. Một số có timestamp, một số không. Vì vậy tất cả kết quả lịch sử được dùng như lead để điều tra và gắn **STALE_OR_UNVERIFIED**, không xem là xác nhận hiện trạng. Audit details hiện tại cũng thiếu dataset digest được ghi cùng lúc sinh; report mới ở đây lưu digest hiện tại và endpoint snapshot.\n\n## Kết luận và bước tiếp theo\n\n1. **Lỗi nội dung được xác định:** 3 ID theo heuristic của report audit cũ: 12, 61, 64. Đây là finding theo payload lúc đó; dataset local đã thay đổi trong lúc thực hiện bàn giao, nên cần tái chạy detector trên snapshot cuối trước khi kết luận hiện trạng.\n2. **Xung đột đáp án chưa giải quyết:** ${conflictRows.length} ID theo cờ legacy; giá trị từ nguồn ngoài chỉ dùng khi question text khớp chính xác và vẫn không phải nguồn chính thức.\n3. **Production drift ảnh hưởng nội dung học:** ${findings.counts.learningImpactDriftQuestionIds} unique ID (gồm nội dung text/answer và/hoặc trường visual). Drift tổng là ${new Set(driftRows.map(r=>r.id)).size}, trong đó ${findings.counts.metadataOnlyDriftQuestionIds} ID chỉ metadata.\n4. **Chỉ chưa được xác minh:** 600/600 chưa được audit này đối chiếu độc lập với PDF/nguồn chính thức. Con số này bao gồm cả các câu có cờ vấn đề; các nhóm giao nhau.\n5. Để xác minh toàn bộ: đưa vào repository PDF nguồn đúng phiên bản 2023 cùng metadata trang/phiên bản; thực hiện review trực quan có người xác nhận question, toàn bộ options, answer marker/correctIndex, explanation và visual của từng ID; resolve dispute theo tài liệu nguồn có thẩm quyền. Để xác nhận bộ hiện hành, cần tài liệu chính thức hiện hành và ngày hiệu lực. Cần cập nhật generator để ghi SHA-256 dataset/PDF, upstream commit/version và mapping ID vào mỗi report để tránh stale ambiguity.\n\n**Không PASS:** không có bằng chứng truy nguyên cho 600/600 lần đối chiếu đầy đủ; không sửa nội dung, đáp án hay production trong tác vụ này.\n`;
fs.writeFileSync(path.join(root,'reports/audit-600-production-drift.csv'),driftCsv);
fs.writeFileSync(path.join(root,'reports/audit-600-answer-disputes.csv'),disputeCsv);
fs.writeFileSync(path.join(root,'reports/audit-600-unique-status-counts.json'),JSON.stringify(findings,null,2)+'\n');
fs.writeFileSync(path.join(root,'reports/audit-600-root-cause.md'),md);
console.log(JSON.stringify({productionCount:production.length,driftIds:new Set(driftRows.map(x=>x.id)).size,driftRows:driftRows.length,learningDriftIds:findings.counts.learningImpactDriftQuestionIds,metadataOnlyDriftIds:findings.counts.metadataOnlyDriftQuestionIds,disputes:conflictRows.length,contentFlags:findings.counts.contentFlagIds,productionSnapshotHash:endpointHash},null,2));
