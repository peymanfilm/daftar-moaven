// سلام‌وتعارف بر اساس ساعت روز — استخراج از HomeScreen
export function useGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "صبح بخیر";
  if (h < 17) return "وقت بخیر";
  return "شب بخیر";
}
