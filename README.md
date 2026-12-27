# Takara House

Website danh mục bán hàng responsive, sử dụng logo Takara House, Supabase để lưu sản phẩm/ảnh và xác thực quản trị, có thể triển khai dạng static lên Vercel.

## Chạy tại máy

Yêu cầu Node.js 22.12 trở lên.

Kiểm tra phiên bản trước khi chạy:

```sh
node -v
```

Nếu kết quả thấp hơn `v22.12.0` (ví dụ `v12.22.12`), Vite sẽ dừng với lỗi cú pháp khi chạy `npm run dev`. Cài Node.js 22 trở lên từ [nodejs.org](https://nodejs.org/), sau đó đóng và mở lại terminal (hoặc khởi động lại VS Code).

Kiểm tra `node -v` và `which node` để chắc terminal đang dùng Node.js mới; sau đó tại thư mục dự án chạy `npm install` và `npm run dev`.

1. Tạo project Supabase và chạy toàn bộ `supabase/schema.sql` trong SQL Editor. Nếu database đã tồn tại, chạy lại toàn bộ file để thêm các cột `category` và `price` cho bảng `products`.
2. Tạo file `.env.local` từ `.env.example`, điền Project URL và anon/public key trong Supabase **Project Settings → API**.
3. Trong Supabase **Authentication → Providers → Email**, bật đăng nhập email/password và tắt xác nhận email nếu dùng bí danh `daiphong@example.com`.
4. Tạo user Auth với email `daiphong@example.com` và mật khẩu mạnh. Tài khoản dùng tên đăng nhập `daiphong` trên website.
5. Chạy câu lệnh SQL ở cuối `supabase/schema.sql` để cấp quyền quản trị cho user vừa tạo.
6. Cài và chạy:

   ```sh
   npm install
   npm run dev
   ```

Không đặt mật khẩu hoặc `service_role` key trong `.env.local` của website. Frontend chỉ cần anon key; quyền sửa/xóa và tải ảnh được giới hạn bằng Row Level Security trong Supabase.

## Ngôn ngữ và nội dung trang

Khách truy cập có thể chuyển giữa tiếng Việt và tiếng Nhật bằng nút ngôn ngữ trên thanh đầu trang; lựa chọn được lưu trên trình duyệt. Nội dung nút, nhãn, trạng thái và giao diện quản trị được quản lý tập trung trong `src/translations.js`.

Admin có thể mở **Quản trị viên → Nội dung trang** để sửa thông điệp đầu trang, phần giới thiệu, tiêu đề danh mục và nội dung liên hệ cho từng ngôn ngữ. Nội dung được lưu chung trong Supabase để mọi người truy cập đều thấy bản cập nhật. Nếu đã tạo Supabase trước khi thêm tính năng này, chạy lại toàn bộ `supabase/schema.sql` trong SQL Editor để tạo bảng và quyền cần thiết. Thông tin tên/model sản phẩm tiếp tục dùng nội dung do admin nhập, không tự dịch.

## Deploy lên Vercel

1. Đẩy thư mục này lên một repository Git riêng và import repository vào Vercel.
2. Thêm `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` vào Environment Variables của Vercel.
3. Build command: `npm run build`; output directory: `dist`.
4. Deploy. Dữ liệu sản phẩm và hình ảnh được lưu ở Supabase, không lưu trên máy của khách truy cập.

## Quản lý hàng hóa

Mở **Quản trị viên** ở cuối trang hoặc truy cập `/admin.html`, sau đó đăng nhập bằng `daiphong` cùng mật khẩu đã tạo trong Supabase. Phiên đăng nhập được lưu an toàn trong bộ nhớ cục bộ của trình duyệt và tự khôi phục khi tải lại trang; chọn **Đăng xuất** để kết thúc phiên. Admin có trang riêng để thêm, sửa, xóa hàng hóa và tải nhiều ảnh cho mỗi sản phẩm. Mỗi ảnh tối đa 5 MB; định dạng hỗ trợ JPEG, PNG, WebP.
