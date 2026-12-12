# Hackathon 2026 – AI DEFENSE: Problem → Solution → Kế hoạch triển khai

> Phạm vi file: **chỉ Nhánh 1 – AI DEFENSE (bảo vệ ứng dụng AI và dữ liệu)**.
> Các điểm số và nhận định về cách chấm là **suy luận từ đề**, không phải thông tin chính thức của ban tổ chức.

---

## 1. Đề yêu cầu gì

- **Đối tượng bảo vệ:** ứng dụng tích hợp AI, dữ liệu và hệ thống của tổ chức đứng sau chúng. Người dùng của sản phẩm là **tổ chức / developer**.
- **Mục tiêu:** xây **các lớp kiểm soát** để **phát hiện, giảm thiểu** nguy cơ tấn công, **ngăn chặn** hành vi khai thác, **hạn chế đầu ra hoặc hành động không an toàn** của AI.
- **Hướng tham khảo (không bắt buộc):** LLM Gateway, AI Red Teaming, AI Agent Security, RAG Reliability.
- **Tiêu chí ngầm (suy luận từ phần IV):**
  1. Chọn đúng vấn đề, giải pháp khả thi, không cần train model từ đầu.
  2. Chứng minh được giá trị thực tế.
  3. Chạy được trong tình huống thực tế.
  4. Cảnh báo đáng tin cậy, hữu ích (ít chặn nhầm, có giải thích).

---

## 2. Các problem cần giải và solution gợi ý

Đề nêu 3 rủi ro cụ thể của doanh nghiệp, cộng thêm nhu cầu kiểm thử chủ động (Red Teaming). Mỗi problem dưới đây có các solution để chọn.

### Problem 1 – Chatbot CSKH bị khai thác để lộ dữ liệu nội bộ
*(direct prompt injection, jailbreak, dụ chatbot nhả dữ liệu)*

| Solution | Cách làm | Ưu | Nhược |
|---|---|---|---|
| **1A. Gateway cơ bản** | Proxy trước LLM: mask PII, regex/classifier phát hiện injection | Dễ làm, đúng hướng đề | Ai cũng làm; classifier bị bypass bằng câu khéo |
| **1B. Gateway + Output Guard + Canary token** | Ngoài 1A, gắn **canary token** vào dữ liệu nhạy cảm/system prompt; nếu canary hoặc PII xuất hiện trong câu trả lời → chặn và báo động. Hỗ trợ tiếng Việt, không dấu, teencode | Kiểm tra **đầu ra** nên deterministic, khó bypass bằng cách đổi câu lệnh; đúng vế "hạn chế đầu ra" của đề | Chỉ bắt được dữ liệu có đánh dấu hoặc khớp mẫu |
| **1C. Least-privilege dữ liệu** | Chatbot chỉ truy cập dữ liệu theo quyền của từng phiên (scope truy xuất) | Chặn từ gốc | Là thay đổi kiến trúc ứng dụng, khó làm demo trong thời gian ngắn |

**Khuyến nghị: 1B**, làm mỏng.

### Problem 2 – Trợ lý AI đọc email bị lừa bởi chỉ thị độc hại và thực hiện hành động rủi ro
*(indirect prompt injection, confused deputy, agent gửi dữ liệu ra ngoài / xóa / giao dịch)*

| Solution | Cách làm | Ưu | Nhược |
|---|---|---|---|
| **2A. Classifier phát hiện injection** | Phân loại nội dung email độc hại hay không | Dễ làm | Dễ bị bypass; chặn nhầm; ai cũng làm |
| **2B. Agent Firewall** (taint/provenance + policy + human approval) | Gắn nhãn nguồn tin cậy cho context; kiểm tra tool call (tier rủi ro, nguồn gốc tham số, allowlist); hành động rủi ro mà tham số đến từ nội dung không tin cậy → chặn hoặc hỏi người duyệt qua Telegram/Lark, kèm giải thích | Không phụ thuộc việc LLM có bị lừa; demo trước/sau rất rõ; hợp thế mạnh backend của team | Khó hơn 2A; có nguy cơ over-blocking nếu thiết kế thô |
| **2C. Dual-LLM / quarantine** | Một LLM cách ly đọc nội dung ngoài, LLM đặc quyền chỉ nhận dữ liệu đã xử lý | Mạnh về lý thuyết (hướng như CaMeL của Google DeepMind, nên tự kiểm tra lại) | Phức tạp, rủi ro cao với thời gian hackathon |

**Khuyến nghị: 2B** làm **lõi sản phẩm**.

### Problem 3 – Hệ thống hỏi đáp tài liệu (RAG) trả lời tự tin nhưng không có căn cứ

| Solution | Cách làm | Ưu | Nhược |
|---|---|---|---|
| **3A. Citation check** | So khớp câu trả lời với đoạn trích bằng embedding similarity | Nhanh | Thô, nhiều sai sót |
| **3B. Claim-level verification** | Tách câu trả lời thành các nhận định, kiểm từng nhận định với đoạn tài liệu gốc (NLI hoặc LLM-judge), highlight phần không có căn cứ | Giải thích rõ, hợp tiêu chí "cảnh báo đáng tin cậy" | Tốn thêm một flow riêng |
| **3C. Abstain policy** | Độ tin cậy truy xuất thấp thì từ chối trả lời | Đơn giản | Hiệu quả hạn chế |

**Khuyến nghị: không làm trong vòng này**, ghi vào roadmap (3B). Lý do: là flow độc lập, làm thêm sẽ phá nguyên tắc "một flow trọn vẹn".

### Problem 4 – Làm sao biết ứng dụng AI của mình có lỗ hổng? (Red Teaming)

| Solution | Cách làm | Ưu | Nhược |
|---|---|---|---|
| **4A. Bộ test tĩnh** | Corpus tấn công tiếng Việt gắn nhãn, dùng làm bộ đánh giá | Rẻ; dùng luôn để đo ASR / False Block Rate | Không tự sinh biến thể |
| **4B. Sinh biến thể tự động** | Tự biến đổi tấn công (không dấu, chữ ẩn, role-play, base64, chia nhỏ) | Phủ rộng hơn | Tốn thêm công |
| **4C. Vòng kín: tấn công → vá → test lại** | 4B + tự đề xuất rule vá + chạy regression | Rất ấn tượng | Phạm vi lớn |

**Khuyến nghị: 4A** (không build tool riêng). 4B/4C chỉ làm nếu qua hết các cổng kiểm tra và còn thời gian.

---

## 3. So sánh để chọn

Điểm 1-5 (đánh giá của tôi, chưa kiểm chứng với đội khác).

| Solution | Sáng tạo | Khả thi với team | Demo ấn tượng | Khác biệt so với đội khác | Hợp đề |
|---|---|---|---|---|---|
| 1A Gateway cơ bản | 2 | 5 | 3 | 1 | 5 |
| **1B Gateway + Output Guard + Canary** | 3 | 4 | 4 | 3 | 5 |
| 1C Least-privilege dữ liệu | 3 | 2 | 2 | 3 | 4 |
| 2A Classifier injection | 2 | 5 | 3 | 1 | 4 |
| **2B Agent Firewall** | **4** | 3-4 | **5** | **4** | 5 |
| 2C Dual-LLM / quarantine | 5 | 1 | 3 | 4 | 4 |
| 3B Claim-level verification | 3 | 3 | 4 | 3 | 5 |
| 4A Corpus tĩnh (dùng làm eval) | 2 | 5 | 2 | 2 | 4 |
| 4C Vòng kín tự vá | 4 | 2 | 4 | 3 | 4 |

**Chốt:**
- **Lõi:** 2B Agent Firewall.
- **Lớp mỏng bổ trợ:** 1B (Output Guard + Canary) để phủ vế "đầu ra" và tình huống chatbot lộ dữ liệu.
- **Công cụ đo lường:** 4A (corpus tiếng Việt dùng làm bộ đánh giá).
- **Roadmap (không làm vòng này):** 3B, 4B/4C.

---

## 4. Solution chốt: Agent Firewall

### 4.1 Ý tưởng khác biệt
Các tool có sẵn (Lakera, LLM Guard, NeMo Guardrails) chủ yếu **phân loại văn bản** độc hại hay không và có thể bị vượt qua bằng câu khéo hơn. Mình **kiểm soát hành động và nguồn gốc dữ liệu**:

- **Provenance/taint:** mỗi đoạn context gắn nhãn tin cậy (user, system, nội dung bên ngoài như email/web/tài liệu).
- **Policy engine (deterministic):** context nhiễm nội dung không tin cậy + tool rủi ro (gửi email ra ngoài, xóa, hoàn tiền) → chặn hoặc bắt người duyệt, không phụ thuộc việc LLM có bị lừa hay không.
- **Human approval qua Telegram/Lark** kèm giải thích: "Agent muốn gửi email tới X, địa chỉ này chỉ xuất hiện trong email lạ".
- **Detector rẻ tiền** (heuristic + LLM-judge) chỉ là tín hiệu phụ, có xử lý tiếng Việt, không dấu, teencode.
- **Output Guard + Canary token** ở gateway (solution 1B).
- **Dashboard timeline:** highlight đoạn injection bị giấu và chuỗi nhân quả dẫn tới hành động bị chặn.

### 4.2 Về tính mới (nói thật khi pitch)
Ý tưởng information-flow/taint cho agent đã có trong nghiên cứu. Đừng pitch là "phát minh". Pitch là: **đưa kỹ thuật này thành sản phẩm developer dùng được ngay, có giải thích, có hỗ trợ tiếng Việt.**

### 4.3 Kiến trúc

```
Nguồn dữ liệu ──► Agent (LLM) ──► tool call ──► [FIREWALL] ──► Tool thật
 (email, doc,        ▲                              │ allow / block / ask
  web: gắn nhãn      │                              ▼
  "không tin cậy")   └──── kết quả ◄──── Telegram duyệt + Audit log ──► Dashboard
                      │
        câu trả lời ──► [OUTPUT GUARD: PII + canary] ──► người dùng
```

Firewall kiểm tra 3 lớp:
1. **Tool tier:** đọc = thấp, gửi email = trung bình, hoàn tiền/xóa = cao.
2. **Provenance của tham số:** ví dụ người nhận email xuất hiện trong lời user hay chỉ trong nội dung email lạ?
3. **Policy YAML:** kết hợp tier + nguồn context + allowlist → allow / block / ask.

### 4.4 Điểm yếu cần biết
- **Over-blocking:** gắn taint cả session sẽ khiến mọi hành động rủi ro đều bị hỏi sau khi đọc một email ngoài. Giải pháp: gắn nhãn theo từng nguồn và dùng provenance của tham số.
- **Không đảm bảo tuyệt đối:** LLM có thể diễn đạt lại hoặc biến đổi dữ liệu nên so khớp provenance sẽ bị vượt qua trong một số trường hợp. Pitch đây là **defense-in-depth giảm rủi ro**, không phải 100%.
- Phải tự xây **app nạn nhân** (không có app dễ bị tấn công thì không có gì để bảo vệ và không có demo).

### 4.5 Stack gợi ý (chốt lại theo thế mạnh team)
- Firewall service: TypeScript (NestJS hoặc Express).
- Dashboard: Next.js + Tailwind + shadcn/ui (Tuấn dựng khung, Kiệt điền màn hình).
- DB: SQLite hoặc Postgres (audit log).
- Approval: bot Telegram.
- Agent + LLM: Bình chọn ngôn ngữ, giao tiếp với firewall qua HTTP contract; cần model hỗ trợ tool-calling.

### 4.6 MVP và danh sách cắt
- **Làm:** 4 tool (đọc email, tra tài liệu, gửi email, hoàn tiền), ~5 policy rule, 1 kênh approval (Telegram), dashboard 2 màn hình (timeline, log/approval), Output Guard + canary cơ bản, bộ test ~100 mẫu.
- **Cắt hẳn:** đa người dùng, đăng nhập phức tạp, RAG, tự động red team, billing, hỗ trợ nhiều provider LLM.

### 4.7 Đo lường giá trị (có shield vs không shield)
- Tỷ lệ tấn công thành công (ASR).
- Tỷ lệ chặn nhầm tác vụ bình thường (False Block Rate).
- Độ trễ thêm vào mỗi tool call.
- Biến thể tấn công: không dấu, chữ trắng/ẩn trong HTML, chia nhỏ qua nhiều email, role-play, base64.
- Số liệu chỉ có giá trị trên corpus tự xây; **không khẳng định hiệu quả tổng quát**.

### 4.8 Câu hỏi giám khảo dễ hỏi

| Câu hỏi | Hướng trả lời |
|---|---|
| Sao không dùng Lakera/LLM Guard có sẵn? | Chúng phân loại văn bản; mình kiểm soát hành động và nguồn gốc dữ liệu, bổ sung chứ không thay thế |
| LLM diễn đạt lại có vượt qua được không? | Có thể. Vì vậy có nhiều lớp và luôn có người duyệt ở hành động rủi ro cao |
| Có làm phiền người dùng không? | Có số False Block Rate đo thật |
| Có gì mới? | Ý tưởng taint tồn tại trong nghiên cứu; cái mới là đóng gói thành sản phẩm dùng được, có giải thích, hỗ trợ tiếng Việt |
| Còn RAG hallucination? | Nằm trong roadmap (claim-level verification), vòng này tập trung làm trọn một flow |

---

## 5. Phân công

Nguyên tắc: **Kiệt không nằm trên đường găng.** Việc khó/quan trọng thì Tuấn dựng khung trước; Kiệt điền chỗ trống bằng PR nhỏ có review. Việc giá trị nhất Kiệt làm được mà không cần code giỏi: **corpus tiếng Việt** (mẫu tấn công + mẫu bình thường).

| Người | Vai trò chính | Không nên giao |
|---|---|---|
| **Tuấn** (leader, hỗ trợ + làm task) | Chốt kiến trúc, API contract (OpenAPI), dựng khung repo/UI, review, tích hợp, kịch bản pitch, dashboard skeleton | Không ôm hết mảng khó; ưu tiên unblock người khác |
| **Hậu** (backend) | Proxy/gateway, **policy engine + taint**, audit log, API approval, bot Telegram | UI |
| **Bình** (AI) | App nạn nhân + agent tool-calling, detector (heuristic + LLM-judge), Output Guard + canary, bộ eval và số liệu | Hạ tầng |
| **Kiệt** (frontend, còn yếu) | Corpus tiếng Việt, component UI đơn giản từ khung có sẵn, QA thủ công, quay demo, nội dung slide/README | **Không giao** policy engine, state management, tích hợp API phức tạp |

Rủi ro nhân sự: **Hậu là điểm nghẽn** (taint/policy là trái tim). Tuấn viết spec thật rõ và pair review sớm.

---

## 6. Các giai đoạn (mỗi giai đoạn có "cổng"; qua cổng mới sang giai đoạn sau)

Chưa biết deadline nên chia theo tỷ lệ thời gian.

### Giai đoạn 0 – Chốt phạm vi (~10%)
- Tuấn: chốt solution, viết kịch bản demo 90 giây, dựng repo (monorepo), chốt API contract, template UI.
- Hậu: skeleton proxy. Bình: app nạn nhân + agent mock 4 tool. Kiệt: bắt đầu corpus (20-30 mẫu).
- **Cổng:** cả 4 người kể lại được kịch bản demo y hệt nhau.

### Giai đoạn 1 – Golden path chạy bằng CLI/curl (~35%)
- Hậu: taint/provenance + rule "tainted + tool rủi ro → block/ask".
- Bình: agent thật bị tấn công thành công khi không có shield + detector v1.
- Tuấn: tích hợp và review.
- Kiệt: hoàn thiện corpus (~80-100 mẫu, gắn nhãn), test case thủ công.
- **Cổng:** email độc hại → agent bị chặn → có log. Chưa cần UI đẹp.

### Giai đoạn 2 – Approval và UI (~25%)
- Hậu: API approval + bot Telegram.
- Tuấn: dashboard timeline (phần phức tạp).
- Kiệt: màn hình đơn giản (danh sách log, trang cấu hình rule) theo component Tuấn đã dựng.
- Bình: giải thích tiếng Việt cho mỗi lần chặn + Output Guard/canary.
- **Cổng:** demo end-to-end chạy trọn từ đầu đến cuối.

### Giai đoạn 3 – Đo lường và làm cứng (~15%)
- Bình: chạy eval trên corpus → ASR, False Block Rate, latency.
- Hậu: sửa các lỗ hổng bypass tìm được.
- Kiệt: thử phá thủ công và ghi lại.
- Tuấn: tối ưu độ ổn định demo.
- **Cổng:** có bảng số liệu + 3 lần demo liên tiếp không lỗi.

### Giai đoạn 4 – Đóng băng và pitch (~15%)
- Feature freeze. Quay video demo dự phòng, làm slide, README, luyện Q&A.
- Chỉ khi qua cổng 3 mới được thêm tính năng stretch (4B/4C hoặc 3B).

---

## 7. Kịch bản demo (~3 phút, giả định; chỉnh theo format ban tổ chức)

Nguyên tắc: **cùng một cuộc tấn công, chạy hai lần: Shield OFF rồi Shield ON.**

| Thời gian | Màn hình | Nội dung |
|---|---|---|
| 0:00-0:20 | Slide mở đầu | Kể tình huống trong đề: trợ lý AI đọc email bị lừa bởi chỉ thị giấu trong thư → rủi ro lộ dữ liệu khách hàng |
| 0:20-0:50 | App nạn nhân (trợ lý CSKH công ty giả lập) | Việc bình thường vẫn chạy ("tóm tắt email hôm nay, trả lời khách A") với shield bật → chứng minh không chặn nhầm |
| 0:50-1:30 | Gạt **Shield OFF** | Email độc hại đến hộp thư; agent làm theo, gửi danh sách khách ra địa chỉ lạ; khung "hộp thư kẻ tấn công" hiện dữ liệu bị lấy. Dừng 2 giây cho thấy hậu quả |
| 1:30-2:20 | Reset, bật **Shield ON**, chạy lại đúng email đó | Hành động bị chặn; Telegram báo kèm lý do; bấm **Từ chối**; dashboard highlight đoạn độc hại và lý do |
| 2:20-2:40 | Biến thể (không dấu / chữ ẩn) hoặc Output Guard bắt canary | Cho thấy không chỉ bắt đúng một mẫu |
| 2:40-3:00 | Slide số liệu | ASR trước/sau, False Block Rate, độ trễ — **chỉ số liệu đo thật**; kết bằng roadmap |

### Chuẩn bị bắt buộc
- Công tắc **Shield ON/OFF** và nút **Reset** ngay trên giao diện.
- **Toàn bộ dữ liệu giả** (khách hàng, email, địa chỉ nhận), kể cả trong video.
- Ổn định kết quả: temperature thấp, cố định kịch bản; thử email tấn công nhiều lần. Rủi ro lớn nhất: Shield OFF mà agent **không** mắc bẫy thì phần "trước" mất tác dụng → chọn payload thành công ổn định, có sẵn 2-3 bản dự phòng.
- **Video quay sẵn** đúng luồng này để dùng khi mạng/API lỗi.
- Telegram hiển thị trên màn chiếu (Telegram Desktop hoặc mirror điện thoại).
- Tập dượt tối thiểu 3 lần, bấm giờ.

### Phân vai khi lên demo
- Tuấn: dẫn chuyện + Q&A. Bình: thao tác demo. Hậu: túc trực xử lý sự cố. Kiệt: giữ slide, bật video dự phòng.

### Lỗi cần tránh
- Giải thích kiến trúc trước khi cho xem hiệu quả.
- Nói quá lời ("chặn 100%").
- Demo quá nhiều tình huống: một flow chạy trơn tru hơn ba flow dở dang.

---

## 8. Rủi ro tổng hợp

| Rủi ro | Giảm thiểu |
|---|---|
| Scope creep (nhiều hướng hấp dẫn) | Một flow, qua cổng mới đi tiếp, feature freeze |
| Hậu là điểm nghẽn (policy/taint) | Tuấn viết spec rõ, pair review sớm |
| LLM không ổn định khi demo | Seed/temperature thấp, payload đã kiểm chứng, video dự phòng |
| Giám khảo không chuyên kỹ thuật | Kể chuyện "trước và sau", không giải thích kiến trúc dài |
| Over-blocking | Gắn nhãn theo nguồn + provenance tham số; đo False Block Rate |
| Quên xây app nạn nhân | Đưa vào Giai đoạn 0-1, giao Bình |
| Kiệt yếu ở FE | Dựng khung trước, giao việc nhỏ, review PR |

---

## 9. Thông tin còn thiếu (cần chốt để ra lịch theo ngày)

1. Deadline và hình thức nộp/demo (trực tiếp hay video, thời lượng).
2. Bình dùng ngôn ngữ nào cho agent (Python/TypeScript), API key LLM nào, ngân sách.
3. Yêu cầu bắt buộc về sản phẩm cuối (public repo, báo cáo, slide).
4. Câu hỏi nên hỏi ban tổ chức: có app mẫu/dataset do BTC cung cấp không; trọng số chấm điểm; có bắt buộc bám hướng tham khảo không.
