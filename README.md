# QuizNote — Ứng dụng ôn thi trắc nghiệm cho iPhone & iPad

QuizNote đã được xây dựng lại hoàn toàn bằng **React Native (Expo + TypeScript)** tối ưu cho **iOS và iPadOS**, lưu trữ 100% nội bộ trên thiết bị (không cần backend, không cần tài khoản) và đã **loại bỏ hoàn toàn** các tính năng TOEIC, Luyện Code và Từ điển.

## Giao diện thích ứng iPhone & iPad
- **iPhone**: Thanh điều hướng Bottom Tab Bar chuẩn iOS (`Ôn thi`, `Flashcard`, `Ôn sai`, `Lịch sử`, `Cài đặt`), Safe Area đầy đủ, phản hồi rung Taptic/Haptics.
- **iPad**: Giao diện Sidebar Split-View (`supportsTablet: true`, hỗ trợ cả dọc & ngang), lưới thẻ nhiều cột, bảng câu hỏi hiển thị song song ngay trong phòng thi và trình tạo đề.
- **Giao diện Sáng / Tối / Theo hệ thống iOS**.

## Tính năng cốt lõi
- **Quản lý Môn học & Đếm ngược kỳ thi (KPI Pacer)**: Đặt ngày thi cho từng môn để tự động chia số câu hỏi cần ôn mỗi ngày và mở ngay phiên luyện tập ưu tiên câu chưa thuộc / hay sai.
- **Trình tạo đề 4 bước (Quiz Builder)**:
  - **Smart Import**: Dán hàng trăm câu hỏi (`Câu 1: ... A. B. C. D.` hoặc `[<$>]`), tự nhận diện câu hỏi Điền chỗ trống (`___`) và Đúng/Sai/Not Given.
  - **Quét OCR nhiều trang ảnh**: Chụp ảnh trực tiếp bằng Camera iPhone/iPad hoặc chọn từ Thư viện ảnh, tăng tương phản và trích xuất chữ tiếng Việt + Anh.
  - **Dán bảng đáp án nhanh**: Nhập chuỗi `1A 2B 3C...` hoặc `ABCD...` để gán đáp án hàng loạt.
  - Hỗ trợ 4 dạng câu hỏi: Trắc nghiệm, Đúng/Sai/Not Given, Điền khuyết, Nối cặp; hỗ trợ đoạn văn chung, ảnh minh họa, thẻ phân loại và công thức Toán học (`$...$`, `$$...$$`).
- **Phòng thi & Luyện tập**:
  - 2 chế độ: **Luyện tập** (chấm ngay, hiện giải thích) và **Thi thử** (đếm ngược thời gian, chấm khi nộp).
  - Đảo câu hỏi, đảo đáp án, tự động chuyển câu (Auto-Next), che đáp án, gạch bỏ phương án loại trừ, đánh dấu câu hỏi, ghi chú mẹo nhớ cá nhân.
  - **Trộn đề tổng hợp** từ nhiều bộ đề trong cùng một môn.
- **Flashcard & Trung tâm Ôn câu sai**: Lật thẻ từ câu hỏi trắc nghiệm hoặc thẻ ghi nhớ riêng; lọc câu hay sai, câu đánh dấu và theo thẻ phân loại.
- **Chia sẻ & Nhận đề qua QR Code**: Tạo mã QR (hỗ trợ chia phần cho đề dài), chia sẻ qua AirDrop/Tin nhắn, và quét mã QR trực tiếp bằng Camera iPhone/iPad (tương thích ngược với mã nén QuizNote cũ).
- **Sao lưu & Khôi phục JSON**: Xuất file JSON qua iOS Share Sheet (Lưu vào Tệp / iCloud Drive / AirDrop) và nhập lại bản sao lưu từ máy tính hoặc iPhone/iPad khác (tương thích 100% file backup QuizNote Web).

## Hướng dẫn chạy thử trên iPhone / iPad từ máy Windows

1. Cài đặt ứng dụng **Expo Go** miễn phí từ App Store trên iPhone hoặc iPad.
2. Đảm bảo máy tính Windows và iPhone/iPad dùng chung một mạng Wi-Fi (hoặc dùng chế độ `--tunnel`).
3. Chạy lệnh tại thư mục dự án:
   ```bash
   npm install
   npx expo start
   ```
   *(Nếu mạng nội bộ chặn LAN, dùng `npx expo start --tunnel`)*
4. Mở Camera trên iPhone/iPad quét mã QR hiện trên Terminal để mở trực tiếp ứng dụng trong **Expo Go**.

## Đóng gói file cài đặt `.ipa` cho iPhone / iPad (không cần máy Mac)

Sử dụng **EAS Build** của Expo (đã cấu hình sẵn trong `eas.json` và `app.json`):

```bash
npm install -g eas-cli
eas login
eas build --platform ios --profile preview
```
