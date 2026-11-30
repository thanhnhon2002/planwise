# PlanWise

**Kế hoạch & Chi tiêu** · https://thanhnhon2002.github.io/planwise/

App lập kế hoạch công việc và quản lý chi tiêu, dùng được trên **máy tính và điện thoại**.
Chạy offline và cài lên màn hình chính như app thật (PWA). Không cần server, không cần đăng nhập.

## Tính năng

**📋 Công việc**
- Xem theo ngày: chuyển ngày trước/sau, chọn ngày bất kỳ.
- Thêm nhanh bằng một dòng, ví dụ `9:00 Họp nhóm` hoặc `14h30 Gọi khách !` (dấu `!` = ưu tiên cao).
- Mỗi việc có giờ, mức ưu tiên, loại việc và ghi chú.
- Lặp lại: hằng ngày, ngày làm việc (T2–T6), hằng tuần, hằng tháng.
- Báo việc quá hạn, có nút dời hết sang hôm nay.
- Lọc theo Chưa xong / Quá hạn / Đã xong, và tìm kiếm.

**📅 Lịch tháng**: mỗi ngày hiện số việc chưa xong và số tiền đã chi. Bấm vào một ngày để xem chi tiết ngày đó.

**💸 Chi tiêu cá nhân**
- Ghi khoản thu và khoản chi. Số tiền gõ được kiểu `50k`, `1.5tr`, `2 triệu`.
- Tổng kết theo tháng, biểu đồ chi theo danh mục.
- Ngân sách tháng: cho biết mỗi ngày còn được chi bao nhiêu.

**👥 Chi tiêu nhóm** (phòng trọ, du lịch, ăn chung…)
- Ghi ai trả, chia đều cho những ai.
- App tự tính ai nợ ai và gợi ý cách trả với **ít lần chuyển tiền nhất**.
- Bấm "Đã trả" để ghi nhận một lần thanh toán.
- **Chia sẻ qua link**: bấm 🔗 Chia sẻ, gửi link qua Zalo/Messenger. Người nhận mở link là dữ liệu nhóm được nhập vào app của họ.

**⚙️ Cài đặt**: giao diện sáng/tối, sao lưu và khôi phục bằng file `.json`.

## ⚠️ Lưu ý về dữ liệu

- Dữ liệu lưu **trong trình duyệt của từng máy**. PC và điện thoại **không tự đồng bộ** với nhau.
- Để chuyển dữ liệu sang máy khác: vào Cài đặt → **Tải file sao lưu**, rồi ở máy kia chọn **Khôi phục từ file**.
- Nhóm đồng bộ bằng link chia sẻ, mỗi lần dùng một người cập nhật. Mở link sẽ **thay** dữ liệu nhóm đó trên máy bằng bản trong link.
- Xóa dữ liệu trình duyệt (cookie/site data) sẽ mất dữ liệu app. Nên sao lưu định kỳ.

## Đưa lên GitHub Pages

1. Tạo repo mới trên GitHub, ví dụ `planwise`. Chọn Public (GitHub Pages miễn phí cần repo public).
2. Upload toàn bộ file trong thư mục này lên repo. Cách đơn giản nhất là kéo thả trên web GitHub.
3. Vào **Settings → Pages**. Ở mục *Source* chọn **Deploy from a branch**, branch `main`, thư mục `/ (root)`, rồi bấm Save.
4. Khoảng 1–2 phút sau, app có ở địa chỉ `https://<tên-github>.github.io/planwise/`.

Hoặc dùng lệnh (cần đã cài `git` và `gh`, và đã chạy `gh auth login`):

```bash
cd PlannerApp
git init && git add . && git commit -m "PlanWise"
gh repo create planwise --public --source=. --push
gh api repos/{owner}/planwise/pages -X POST -f "source[branch]=main" -f "source[path]=/"
```

## Cài lên máy

- **Android (Chrome)**: mở link → menu ⋮ → **Thêm vào màn hình chính** / **Cài đặt ứng dụng**.
- **iPhone (Safari)**: nút Chia sẻ → **Thêm vào MH chính**.
- **PC (Chrome/Edge)**: bấm biểu tượng cài đặt ở cuối thanh địa chỉ, hoặc vào Cài đặt trong app → **Cài đặt app**.

## Chạy thử trên máy

```bash
cd PlannerApp
python -m http.server 8000
```
Sau đó mở http://localhost:8000. Nếu mở thẳng file `index.html` thì chế độ offline sẽ không hoạt động.

## Khi sửa code

Mỗi lần sửa xong, tăng số phiên bản `CACHE` trong `sw.js` (ví dụ `planwise-v2` → `planwise-v3`).
Máy người dùng sẽ nhận bản mới sau 1–2 lần mở lại app.

## Cấu trúc

| File | Vai trò |
|---|---|
| `index.html` | Khung giao diện |
| `style.css` | Giao diện (sáng/tối, máy tính/điện thoại) |
| `app.js` | Toàn bộ logic: công việc, lịch, chi tiêu, nhóm, sao lưu |
| `sw.js` | Chạy offline |
| `manifest.webmanifest`, `icons/` | Thông tin để cài thành app |
