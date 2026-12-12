import type { APIRoute } from 'astro';

// Único endpoint serverless del proyecto: el resto del sitio sigue 100 % estático.
export const prerender = false;

const DIAS: Record<string, number> = { '7d': 7, '28d': 28, '365d': 365 };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, max-age=300' },
  });

const vacio = (configured: boolean, message: string) => json({ configured, daily: [], topPages: [], message });

const iso = (d: Date) => d.toISOString().slice(0, 10);

export const GET: APIRoute = async ({ url }) => {
  const range = url.searchParams.get('range') ?? '28d';
  const dias = DIAS[range];
  if (!dias) return vacio(true, 'Parámetro range inválido: usa 7d, 28d o 365d.');

  const clientId = import.meta.env.GSC_CLIENT_ID;
  const clientSecret = import.meta.env.GSC_CLIENT_SECRET;
  const refreshToken = import.meta.env.GSC_REFRESH_TOKEN;
  const siteUrl = import.meta.env.GSC_SITE_URL;
  if (!clientId || !clientSecret || !refreshToken || !siteUrl) {
    return vacio(false, 'Search Console no está configurado: define GSC_SITE_URL, GSC_CLIENT_ID, GSC_CLIENT_SECRET y GSC_REFRESH_TOKEN.');
  }

  try {
    // 1) Refresh token -> access token
    const tk = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });
    if (!tk.ok) return vacio(true, `No se pudo renovar el token de Google (HTTP ${tk.status}). Revisa las credenciales OAuth.`);
    const { access_token } = (await tk.json()) as { access_token?: string };
    if (!access_token) return vacio(true, 'Google no devolvió access_token.');

    // 2) Consultas a Search Console (los datos llevan ~2 días de retraso; se incluye hasta hoy)
    const fin = new Date();
    const ini = new Date(fin);
    ini.setUTCDate(ini.getUTCDate() - (dias - 1));
    const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
    const consulta = (body: object) =>
      fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ startDate: iso(ini), endDate: iso(fin), ...body }),
      });
    const [rd, rp] = await Promise.all([
      consulta({ dimensions: ['date'], rowLimit: 500 }),
      consulta({ dimensions: ['page'], rowLimit: 10 }),
    ]);
    if (!rd.ok || !rp.ok) {
      const st = !rd.ok ? rd.status : rp.status;
      return vacio(true, `Search Console respondió HTTP ${st}. Verifica GSC_SITE_URL (p. ej. sc-domain:ejemplo.com o la URL con barra final) y que la cuenta tenga acceso.`);
    }
    const dd = (await rd.json()) as { rows?: { keys: string[]; clicks: number; impressions: number }[] };
    const pp = (await rp.json()) as { rows?: { keys: string[]; clicks: number; impressions: number }[] };

    // Serie continua día a día (los días sin datos cuentan 0)
    const mapa = new Map((dd.rows ?? []).map((r) => [r.keys[0], r]));
    const daily: { date: string; clicks: number; impressions: number }[] = [];
    for (let d = new Date(ini); d <= fin; d.setUTCDate(d.getUTCDate() + 1)) {
      const k = iso(d);
      const r = mapa.get(k);
      daily.push({ date: k, clicks: r?.clicks ?? 0, impressions: r?.impressions ?? 0 });
    }
    const topPages = (pp.rows ?? [])
      .map((r) => ({ page: r.keys[0], clicks: r.clicks, impressions: r.impressions }))
      .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);

    const hayDatos = topPages.length > 0 || daily.some((d) => d.clicks || d.impressions);
    return json({
      configured: true,
      range,
      daily: hayDatos ? daily : [],
      topPages,
      message: hayDatos ? 'OK' : 'La propiedad aún no tiene datos en este período.',
    });
  } catch {
    return vacio(true, 'Error de red al consultar Google. Reintenta en unos minutos.');
  }
};
