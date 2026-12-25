"""
Rendu des messages JeMentore (texte brut + HTML brandé + campagnes CMS).
"""
from __future__ import annotations

from django.utils.html import escape

from .config import (
    INLINE_LOGO_CID,
    build_site_url,
    get_accent_color,
    get_brand_color,
    get_contact_recipient,
    get_logo_img_src,
    get_teal_color,
)
from .formatting import clean_subject

CATEGORY_BANNER_META = {
    'BIRTHDAY': ('Joyeux anniversaire', '#FFB627', '#12355B'),
    'EVENT': ('Événement & Rencontre', '#0E7C86', '#FFFFFF'),
    'NEWSLETTER': ('Infolettre JeMentore', '#12355B', '#FFFFFF'),
    'THANKS': ('Remerciements solidaires', '#0E7C86', '#FFFFFF'),
    'ONBOARDING': ('Bienvenue sur JeMentore', '#FFB627', '#12355B'),
    'VOLUNTEER_CALL': ('Appel à bénévoles', '#F26B4F', '#FFFFFF'),
    'PARTNER': ('Partenariats & Institutions', '#12355B', '#FFFFFF'),
    'CUSTOM': ('Communication officielle', '#12355B', '#FFFFFF'),
}


def build_email_bodies(
    greeting: str,
    intro=(),
    details=(),
    cta=None,
    big_code: str = '',
    quote=None,
    outro=(),
    signature: str = "L'équipe JeMentore",
    footer: str = '',
    preheader: str = '',
) -> tuple[str, str]:
    """
    Retourne (texte, html) à partir d'une description unique.

    - intro / outro : liste de paragraphes
    - details       : liste de (libellé, valeur)
    - cta           : (libellé du bouton, URL)
    - big_code      : code à afficher en grand (OTP)
    - quote         : (titre, texte) pour afficher un message reçu
    """
    footer = footer or (
        f"E-mail automatique, merci de ne pas répondre directement. "
        f"Contact : {get_contact_recipient()}"
    )
    brand, accent, teal = get_brand_color(), get_accent_color(), get_teal_color()

    # ---------- Texte brut ----------
    t = [greeting, '']
    for p in intro:
        t += [p, '']
    if big_code:
        t += [f'Code de vérification : {big_code}', '']
    if details:
        t += [f'- {label} : {value}' for label, value in details] + ['']
    if quote:
        t += [f'--- {quote[0]} ---', quote[1], '----------------', '']
    if cta:
        t += [f'{cta[0]} :', cta[1], '']
    for p in outro:
        t += [p, '']
    t += [signature, '---', footer]
    text = '\n'.join(t) + '\n'

    # ---------- HTML ----------
    def para(p):
        return (
            f'<p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#334155;">'
            f'{escape(p).replace(chr(10), "<br>")}</p>'
        )

    h = [para(greeting)]
    h += [para(p) for p in intro]

    if big_code:
        code_str = str(big_code).strip()
        h.append(
            f'<table role="presentation" cellpadding="0" cellspacing="0" width="100%" '
            f'style="margin:10px 0 22px 0;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:14px;">'
            f'<tr><td style="padding:18px 20px;text-align:center;">'
            f'<div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;'
            f'color:{teal};margin-bottom:10px;">Code de sécurité à usage unique</div>'
            f'<div style="display:inline-block;padding:14px 20px 14px 28px;background:#FFFFFF;'
            f'border:2px dashed {teal};border-radius:12px;font-family:\'SFMono-Regular\',Consolas,Menlo,monospace;'
            f'font-size:32px;font-weight:800;letter-spacing:10px;color:{brand};'
            f'-webkit-user-select:all;-moz-user-select:all;-ms-user-select:all;user-select:all;">'
            f'{escape(code_str)}</div>'
            f'<div style="margin-top:12px;font-size:12px;color:#475569;line-height:1.5;">'
            f'Cliquez ou appuyez longuement sur le code pour le copier en un geste :<br>'
            f'<span style="display:inline-block;margin-top:6px;padding:4px 10px;background:#E2E8F0;'
            f'border-radius:6px;font-family:\'SFMono-Regular\',Consolas,Menlo,monospace;'
            f'font-size:14px;font-weight:700;color:#0F172A;letter-spacing:1px;'
            f'-webkit-user-select:all;-moz-user-select:all;-ms-user-select:all;user-select:all;">'
            f'{escape(code_str)}</span></div>'
            f'</td></tr></table>'
        )
    if details:
        rows = ''.join(
            f'<tr><td style="padding:6px 14px 6px 0;font-size:13px;color:#64748B;vertical-align:top;'
            f'white-space:nowrap;">{escape(str(label))}</td>'
            f'<td style="padding:6px 0;font-size:14px;color:#0F172A;font-weight:600;">{escape(str(value))}</td></tr>'
            for label, value in details
        )
        h.append(
            f'<table role="presentation" cellpadding="0" cellspacing="0" width="100%" '
            f'style="margin:0 0 20px 0;padding:14px 18px;background:#FAF9F6;border-left:4px solid {accent};'
            f'border-radius:8px;"><tr><td><table role="presentation" cellpadding="0" cellspacing="0">{rows}</table>'
            f'</td></tr></table>'
        )
    if quote:
        h.append(
            f'<div style="margin:0 0 20px 0;padding:14px 18px;border:1px solid #E2E8F0;border-radius:10px;background:#FFFFFF;">'
            f'<div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:{teal};margin-bottom:6px;">'
            f'{escape(quote[0])}</div>'
            f'<div style="font-size:14px;line-height:1.65;color:#1E293B;">'
            f'{escape(quote[1]).replace(chr(10), "<br>")}</div></div>'
        )
    if cta:
        h.append(
            f'<table role="presentation" cellpadding="0" cellspacing="0" style="margin:10px 0 20px 0;"><tr>'
            f'<td style="background:{brand};border-radius:999px;">'
            f'<a href="{escape(cta[1])}" style="display:inline-block;padding:13px 28px;color:#FFFFFF;'
            f'font-size:14px;font-weight:700;text-decoration:none;">{escape(cta[0])}</a></td></tr></table>'
            f'<div style="margin:0 0 18px 0;padding:10px 14px;background:#F8FAFC;border:1px solid #E2E8F0;'
            f'border-radius:8px;font-size:12px;color:#64748B;line-height:1.5;">'
            f'Le bouton ne s&apos;ouvre pas ? Cliquez ou copiez ce lien :<br>'
            f'<a href="{escape(cta[1])}" style="color:{teal};word-break:break-all;font-weight:600;'
            f'-webkit-user-select:all;user-select:all;">{escape(cta[1])}</a></div>'
        )
    h += [para(p) for p in outro]
    h.append(f'<p style="margin:24px 0 0 0;font-size:15px;font-weight:600;color:{brand};">{escape(signature)}</p>')
    body_html = '\n'.join(h)

    logo_src = get_logo_img_src()
    html = f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>JeMentore</title>
</head>
<body style="margin:0;padding:0;background:#F4F6F8;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">{escape(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F8;">
  <tr><td align="center" style="padding:28px 12px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0"
           style="width:100%;max-width:600px;background:#FFFFFF;border-radius:16px;overflow:hidden;
                  border:1px solid #E2E8F0;font-family:'Plus Jakarta Sans','Segoe UI',Roboto,Arial,sans-serif;">
      <tr>
        <td style="height:5px;line-height:5px;font-size:0;background:linear-gradient(90deg,{brand} 0%,{teal} 55%,{accent} 100%);">&nbsp;</td>
      </tr>
      <tr><td style="padding:24px 32px 20px 32px;text-align:center;background:#FFFFFF;border-bottom:1px solid #E2E8F0;">
        <a href="{escape(build_site_url('/'))}" style="text-decoration:none;display:inline-block;">
          <img src="{escape(logo_src)}" alt="JeMentore" width="190"
               style="width:100%;max-width:190px;height:auto;display:block;margin:0 auto;border:0;
                      font-family:Arial,sans-serif;font-size:20px;font-weight:bold;color:{brand};">
        </a>
        <div style="margin-top:6px;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:{teal};">
          Solidarité Éducative &bull; Comores &amp; Diaspora
        </div>
      </td></tr>
      <tr><td style="padding:28px 32px;">
{body_html}
      </td></tr>
      <tr><td style="padding:18px 32px;background:#FAF9F6;border-top:1px solid #E2E8F0;text-align:center;
                     font-size:12px;line-height:1.55;color:#64748B;
                     font-family:'Plus Jakarta Sans','Segoe UI',Roboto,Arial,sans-serif;">
        {escape(footer)}<br>
        <a href="{escape(build_site_url('/'))}" style="color:{brand};font-weight:600;text-decoration:none;">jementore.fr</a>
        &nbsp;&bull;&nbsp; Ngazidja &bull; Ndzuwani &bull; Mwali
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>"""
    return text, html


def build_plain_fallback(spec: dict) -> str:
    """Texte brut minimal, utilisé si la construction du HTML échoue ou pour un canal texte (OCI ONS)."""
    parts = [str(spec.get('greeting', ''))]
    parts += [str(p) for p in spec.get('intro', ())]
    parts += [f"- {label} : {value}" for label, value in spec.get('details', ())]
    if spec.get('big_code'):
        parts.append(str(spec['big_code']))
    if spec.get('quote'):
        quote = spec['quote']
        parts.append(f"{quote[0]} :\n{quote[1]}")
    if spec.get('cta'):
        parts.append(f"{spec['cta'][0]} : {spec['cta'][1]}")
    parts += [str(p) for p in spec.get('outro', ())]
    parts.append(str(spec.get('signature', "L'équipe JeMentore")))
    return '\n\n'.join(p for p in parts if p) + '\n'


def _personalize_email_tokens(raw_text: str, first_name: str = '', last_name: str = '') -> str:
    """Remplace les variables {prenom}, {nom}, {nom_complet} proprement."""
    fn = (first_name or '').strip()
    ln = (last_name or '').strip()
    full = f'{fn} {ln}'.strip() or 'cher membre'
    return (
        str(raw_text or '')
        .replace('{prenom}', fn or 'cher membre')
        .replace('{nom}', ln or '')
        .replace('{nom_complet}', full)
        .replace('  ,', ',')
        .replace(' ,', ',')
    )


def _split_paragraphs(raw_text: str) -> list[str]:
    text = (raw_text or '').replace('\r\n', '\n').strip()
    if not text:
        return []
    blocks = [part.strip() for part in text.split('\n\n') if part.strip()]
    return blocks or [text]


def _parse_highlight_items(raw_items: str) -> list[tuple[str, str]]:
    parsed: list[tuple[str, str]] = []
    for raw_line in (raw_items or '').splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if ':' in line:
            label, val = line.split(':', 1)
            parsed.append((label.strip(), val.strip()))
        else:
            parsed.append(('Info', line))
    return parsed


def build_cms_campaign_content(
    campaign_data: dict,
    *,
    first_name: str = '',
    last_name: str = '',
    for_browser_preview: bool = False,
) -> tuple[str, str, str]:
    """
    Construit (subject, text, html) pour une campagne CMS multi-catégories
    en réutilisant l'habillage JeMentore et le logo du site.
    """
    category = campaign_data.get('category', 'CUSTOM')
    badge_label, badge_bg, badge_fg = CATEGORY_BANNER_META.get(
        category,
        CATEGORY_BANNER_META['CUSTOM'],
    )

    subject = clean_subject(
        _personalize_email_tokens(campaign_data.get('subject') or 'Communication JeMentore', first_name, last_name)
    )
    preheader = _personalize_email_tokens(campaign_data.get('preheader') or subject, first_name, last_name)
    greeting = _personalize_email_tokens(campaign_data.get('greeting') or 'Bonjour,', first_name, last_name)
    intro_raw = _personalize_email_tokens(campaign_data.get('intro_body') or '', first_name, last_name)
    outro_raw = _personalize_email_tokens(campaign_data.get('outro_body') or '', first_name, last_name)
    highlights_raw = _personalize_email_tokens(campaign_data.get('highlight_items') or '', first_name, last_name)
    signature = _personalize_email_tokens(
        campaign_data.get('signature') or "L'équipe JeMentore (jementore.fr)",
        first_name,
        last_name,
    )

    cta_label = (campaign_data.get('cta_label') or '').strip()
    cta_url_raw = (campaign_data.get('cta_url') or '').strip()
    cta = None
    if cta_label and cta_url_raw:
        resolved_url = cta_url_raw if cta_url_raw.startswith(('http://', 'https://')) else build_site_url(
            cta_url_raw if cta_url_raw.startswith('/') else f'/{cta_url_raw}'
        )
        cta = (cta_label, resolved_url)

    spec = dict(
        greeting=greeting,
        intro=_split_paragraphs(intro_raw),
        details=_parse_highlight_items(highlights_raw),
        cta=cta,
        outro=_split_paragraphs(outro_raw),
        signature=signature,
        preheader=preheader,
    )
    text, html = build_email_bodies(**spec)

    badge_html = (
        f'<div style="margin:0 0 18px 0;">'
        f'<span style="display:inline-block;padding:5px 12px;border-radius:999px;'
        f'background:{badge_bg};color:{badge_fg};font-size:11px;font-weight:700;'
        f'letter-spacing:0.8px;text-transform:uppercase;">{escape(badge_label)}</span></div>'
    )
    html = html.replace('<tr><td style="padding:28px 32px;">\n', f'<tr><td style="padding:28px 32px;">\n{badge_html}\n', 1)

    if for_browser_preview:
        html = html.replace(f'cid:{INLINE_LOGO_CID}', '/logo.png')

    return subject, text, html
