# PlanWise

**Kế hoạch & Chi tiêu** · https://thanhnhon2002.github.io/planwise/

App lập kế hoạch công việc và quản lý chi tiêu, dùng được trên **máy tính và điện thoại**.
Chạy offline và cài lên màn hình chính như app thật (PWA). Không cần server, không cần đăng nhập.

## Tính năng

**☀️ Hôm nay**
- Lời chào, 3 ô số liệu: việc trong ngày, tiền đã chi, ngân sách tháng còn lại.
- Dải 7 ngày, ngày đang chọn ở giữa. Bấm ‹ › để đi 1 ngày, nhấn giữ để chạy nhanh, vuốt trên điện thoại.
- Việc xếp theo Cả ngày / Sáng / Chiều / Tối. Thêm nhanh bằng một dòng, ví dụ `9h-11h Họp nhóm` hoặc `14h30 Gọi khách !` (dấu `!` = gấp).

**📋 Công việc**
- Thời gian **bắt đầu** và **kết thúc** (ngày + giờ). Việc kéo dài nhiều ngày hiện trên tất cả các ngày đó.
- Trạng thái: Chưa làm, Đang làm, Tạm ngưng, Trễ hạn, Hoàn thành. Tự chuyển **Trễ hạn** khi quá giờ kết thúc mà chưa xong.
- Mức ưu tiên, loại việc, ghi chú. Lọc theo trạng thái và tìm kiếm.

**📅 Lịch tháng**: mỗi ngày hiện số việc và số tiền đã chi. Bấm vào ngày để xem chi tiết.

**💸 Chi tiêu theo tháng**
- 4 ô tổng quan: Ngân sách tháng, Thu, Chi, Tổng kết (có dấu + / −).
- Lịch từ ngày 1 đến cuối tháng, mỗi ô ghi tổng kết thu chi của ngày. Bấm vào ngày để xem chi tiết.
- Ghi thu chi bằng nút bấm: số tiền cỡ lớn (gõ được `50k`, `1.5tr`), lưới icon danh mục.

**↩️ Hoàn tác**: xóa, đánh dấu xong, dời việc đều có nút Hoàn tác trong 5 giây.

**⚙️ Cài đặt**: giao diện sáng/tối, sao lưu và khôi phục bằng file `.json`.

## ⚠️ Lưu ý về dữ liệu

- Dữ liệu lưu **trong trình duyệt của từng máy**. PC và điện thoại **không tự đồng bộ** với nhau.
- Để chuyển dữ liệu sang máy khác: vào Cài đặt → **Tải file sao lưu**, rồi ở máy kia chọn **Khôi phục từ file**.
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

Mỗi lần sửa xong, tăng số phiên bản `CACHE` trong `sw.js` (ví dụ `planwise-v8` → `planwise-v9`).
Máy người dùng sẽ nhận bản mới sau 1–2 lần mở lại app.

## Cấu trúc

| File | Vai trò |
|---|---|
| `index.html` | Khung giao diện |
| `style.css` | Giao diện (sáng/tối, máy tính/điện thoại) |
| `app.js` | Toàn bộ logic: công việc, lịch, chi tiêu, sao lưu |
| `sw.js` | Chạy offline |
| `manifest.webmanifest`, `icons/` | Thông tin để cài thành app |
