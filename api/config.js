// 화면에서 Supabase에 접속할 때 쓰는 공개 설정 (공개용 anon 키만. 관리자 키는 절대 넣지 않는다)
module.exports = (req, res) => {
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  res.setHeader('Cache-Control', 'no-store');
  if (!url || !anonKey) return res.status(500).json({ error: 'config_missing' });
  res.status(200).json({ url, anonKey });
};
