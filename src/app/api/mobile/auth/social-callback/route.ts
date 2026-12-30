export const dynamic = "force-dynamic";

export async function GET() {
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Redirecting to ADHYANTHA App...</title>
</head>
<body style="font-family: system-ui, sans-serif; text-align: center; padding: 40px; background-color: #f7f5ee;">
  <h3>Authentication successful</h3>
  <p>Redirecting back to the ADHYANTHA Mobile App...</p>
  <script>
    var target = 'adhyantha://oauthredirect' + (window.location.hash || window.location.search || '');
    window.location.href = target;
  </script>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
