-- افزودن نوع مستقل «جلسه برون‌سازمانی» (external_meeting)
-- پیش از این، جلسهٔ برون‌سازمانی به‌اشتباه به external_applicant (ارباب رجوع) نگاشت می‌شد.
ALTER TYPE "MeetingType" ADD VALUE IF NOT EXISTS 'external_meeting';
