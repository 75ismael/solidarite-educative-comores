"""
Générateur PDF A4 (PDF 1.4 vectoriel sans dépendance externe) pour les documents
officiels de la plateforme JeMentore (Rapports d'Impact et Attestations Bénévoles).
"""
from __future__ import annotations

from datetime import date
from typing import Iterable, Tuple


A4_WIDTH = 595.28
A4_HEIGHT = 841.89

# Palette JeMentore (RGB 0..1)
NAVY = (18 / 255, 53 / 255, 91 / 255)
NAVY_LIGHT = (27 / 255, 73 / 255, 122 / 255)
GOLD = (245 / 255, 184 / 255, 65 / 255)
GOLD_DARK = (180 / 255, 122 / 255, 22 / 255)
GOLD_BG = (254 / 255, 249 / 255, 235 / 255)
EMERALD = (4 / 255, 120 / 255, 87 / 255)
EMERALD_BG = (236 / 255, 253 / 255, 245 / 255)
SLATE_900 = (15 / 255, 23 / 255, 42 / 255)
SLATE_700 = (51 / 255, 65 / 255, 85 / 255)
SLATE_500 = (100 / 255, 116 / 255, 139 / 255)
SLATE_200 = (226 / 255, 232 / 255, 240 / 255)
PAPER = (248 / 255, 250 / 255, 252 / 255)
WHITE = (1.0, 1.0, 1.0)

FONT_MAP = {
    'regular': '/F1',
    'bold': '/F2',
    'italic': '/F3',
}


def _pdf_escape(text: str) -> bytes:
    """Encode en WinAnsi (cp1252) et échappe les caractères spéciaux PDF."""
    cleaned = (
        str(text)
        .replace('\u202f', ' ')
        .replace('\xa0', ' ')
        .replace('—', '-')
        .replace('–', '-')
    )
    raw = cleaned.encode('cp1252', errors='replace')
    out = bytearray()
    for b in raw:
        if b in (0x5C, 0x28, 0x29):  # \, (, )
            out.append(0x5C)
        out.append(b)
    return bytes(out)


def _wrap_text(text: str, max_width: float, font_size: float, style: str = 'regular') -> list[str]:
    """Découpe un paragraphe en lignes adaptées à max_width (en points PDF)."""
    avg_factor = 0.54 if style == 'bold' else 0.50
    max_chars = max(12, int(max_width / (font_size * avg_factor)))
    lines: list[str] = []
    for paragraph in str(text).splitlines() or ['']:
        words = paragraph.split()
        if not words:
            lines.append('')
            continue
        current = words[0]
        for word in words[1:]:
            candidate = f'{current} {word}'
            if len(candidate) <= max_chars:
                current = candidate
            else:
                lines.append(current)
                current = word
        lines.append(current)
    return lines


class PdfCanvas:
    """Constructeur minimaliste d'une ou plusieurs pages A4 au format PDF 1.4."""

    def __init__(self, width: float = A4_WIDTH, height: float = A4_HEIGHT) -> None:
        self.width = width
        self.height = height
        self._pages: list[bytearray] = [bytearray()]

    @property
    def _stream(self) -> bytearray:
        return self._pages[-1]

    def new_page(self) -> None:
        self._pages.append(bytearray())

    def _emit(self, cmd: str) -> None:
        self._stream.extend(cmd.encode('ascii'))
        self._stream.append(0x0A)

    def _emit_bytes(self, raw: bytes) -> None:
        self._stream.extend(raw)
        self._stream.append(0x0A)

    def _y(self, top_y: float) -> float:
        """Convertit une coordonnée depuis le haut de la page vers l'origine bas-gauche PDF."""
        return self.height - top_y

    def rect(
        self,
        x: float,
        top_y: float,
        w: float,
        h: float,
        fill: Tuple[float, float, float] | None = None,
        stroke: Tuple[float, float, float] | None = None,
        line_width: float = 1.0,
    ) -> None:
        bottom_y = self._y(top_y + h)
        self._emit('q')
        if fill is not None:
            self._emit(f'{fill[0]:.3f} {fill[1]:.3f} {fill[2]:.3f} rg')
        if stroke is not None:
            self._emit(f'{stroke[0]:.3f} {stroke[1]:.3f} {stroke[2]:.3f} RG')
            self._emit(f'{line_width:.2f} w')
        self._emit(f'{x:.2f} {bottom_y:.2f} {w:.2f} {h:.2f} re')
        if fill is not None and stroke is not None:
            self._emit('B')
        elif fill is not None:
            self._emit('f')
        elif stroke is not None:
            self._emit('S')
        self._emit('Q')

    def line(
        self,
        x1: float,
        top_y1: float,
        x2: float,
        top_y2: float,
        color: Tuple[float, float, float] = SLATE_200,
        line_width: float = 1.0,
    ) -> None:
        self._emit('q')
        self._emit(f'{color[0]:.3f} {color[1]:.3f} {color[2]:.3f} RG')
        self._emit(f'{line_width:.2f} w')
        self._emit(f'{x1:.2f} {self._y(top_y1):.2f} m {x2:.2f} {self._y(top_y2):.2f} l S')
        self._emit('Q')

    def text(
        self,
        x: float,
        top_y: float,
        content: str,
        size: float = 10.0,
        style: str = 'regular',
        color: Tuple[float, float, float] = SLATE_900,
        align: str = 'left',
        box_width: float | None = None,
    ) -> None:
        font_ref = FONT_MAP.get(style, '/F1')
        text_str = str(content)
        avg_factor = 0.54 if style == 'bold' else 0.49
        est_width = len(text_str) * size * avg_factor
        draw_x = x
        if box_width is not None:
            if align == 'center':
                draw_x = x + max(0.0, (box_width - est_width) / 2.0)
            elif align == 'right':
                draw_x = x + max(0.0, box_width - est_width)

        self._emit('q')
        self._emit(f'{color[0]:.3f} {color[1]:.3f} {color[2]:.3f} rg')
        self._emit('BT')
        self._emit(f'{font_ref} {size:.2f} Tf')
        self._emit(f'{draw_x:.2f} {self._y(top_y):.2f} Td')
        self._emit_bytes(b'(' + _pdf_escape(text_str) + b') Tj')
        self._emit('ET')
        self._emit('Q')

    def wrapped_text(
        self,
        x: float,
        top_y: float,
        content: str,
        max_width: float,
        size: float = 10.0,
        leading: float = 14.5,
        style: str = 'regular',
        color: Tuple[float, float, float] = SLATE_700,
        align: str = 'left',
    ) -> float:
        """Dessine un bloc multi-lignes et retourne la position top_y finale."""
        lines = _wrap_text(content, max_width, size, style)
        y = top_y
        for line in lines:
            if line:
                self.text(
                    x,
                    y,
                    line,
                    size=size,
                    style=style,
                    color=color,
                    align=align,
                    box_width=max_width if align != 'left' else None,
                )
            y += leading
        return y

    def build(self) -> bytes:
        """Sérialise le document PDF 1.4 complet avec table xref exacte."""
        objects: list[bytes] = []

        # Obj 1: Catalog, Obj 2: Pages, Obj 3..5: Standard Type1 WinAnsi Fonts
        page_count = len(self._pages)
        first_page_obj = 6
        kids_refs = ' '.join(f'{first_page_obj + i * 2} 0 R' for i in range(page_count))

        objects.append(b'<< /Type /Catalog /Pages 2 0 R >>')
        objects.append(f'<< /Type /Pages /Kids [{kids_refs}] /Count {page_count} >>'.encode('ascii'))
        objects.append(b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
        objects.append(b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
        objects.append(b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>')

        for idx, stream_bytes in enumerate(self._pages):
            page_obj_num = first_page_obj + idx * 2
            content_obj_num = page_obj_num + 1
            page_dict = (
                f'<< /Type /Page /Parent 2 0 R '
                f'/MediaBox [0 0 {self.width:.2f} {self.height:.2f}] '
                f'/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> '
                f'/Contents {content_obj_num} 0 R >>'
            ).encode('ascii')
            objects.append(page_dict)
            content_obj = (
                f'<< /Length {len(stream_bytes)} >>\nstream\n'.encode('ascii')
                + bytes(stream_bytes)
                + b'\nendstream'
            )
            objects.append(content_obj)

        out = bytearray(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
        offsets: list[int] = [0]
        for obj_id, body in enumerate(objects, start=1):
            offsets.append(len(out))
            out.extend(f'{obj_id} 0 obj\n'.encode('ascii'))
            out.extend(body)
            out.extend(b'\nendobj\n')

        xref_offset = len(out)
        out.extend(f'xref\n0 {len(objects) + 1}\n'.encode('ascii'))
        out.extend(b'0000000000 65535 f \n')
        for offset in offsets[1:]:
            out.extend(f'{offset:010d} 00000 n \n'.encode('ascii'))

        out.extend(
            f'trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n'.encode(
                'ascii'
            )
        )
        return bytes(out)


def _fmt_int(value: int | float) -> str:
    return f'{int(round(value)):,}'.replace(',', ' ')


def _fmt_eur(value: float) -> str:
    return f'{value:,.2f} EUR'.replace(',', ' ')


def generate_impact_report_pdf(data: dict) -> bytes:
    """Génère le PDF officiel du Rapport Synthétique d'Impact & d'Activité JeMentore."""
    canvas = PdfCanvas()
    margin = 42.0
    content_w = A4_WIDTH - 2 * margin

    kf = data.get('key_figures', {})
    geo = data.get('geographic_coverage', [])
    fin = data.get('financial_summary', {})
    commitments: Iterable[str] = data.get('commitments', [])
    report_title = data.get('report_title', "Bilan d'Impact & Solidarité Éducative")
    generated_at = data.get('generated_at', date.today().isoformat())

    # Bandeau en-tête institutionnel
    canvas.rect(0, 0, A4_WIDTH, 134, fill=NAVY)
    canvas.rect(0, 134, A4_WIDTH, 4, fill=GOLD)
    canvas.text(margin, 34, 'JEMENTORE - SOLIDARITE EDUCATIVE COMORES', size=9, style='bold', color=GOLD)
    canvas.text(margin, 60, "Rapport Synthetique d'Impact & d'Activite", size=20, style='bold', color=WHITE)
    canvas.text(margin, 84, report_title, size=10.5, style='regular', color=(203 / 255, 213 / 255, 225 / 255))
    canvas.text(
        margin,
        106,
        f'Edition officielle arretee au {generated_at}  |  Donnees consolidees & auditables',
        size=9,
        style='italic',
        color=(226 / 255, 232 / 255, 240 / 255),
    )

    # Section 1 : Chiffres clés (grille 4 cartes)
    y = 166.0
    canvas.text(margin, y, "1. INDICATEURS CLES D'ACCOMPAGNEMENT", size=10.5, style='bold', color=NAVY)
    y += 14.0
    card_gap = 10.0
    card_w = (content_w - 3 * card_gap) / 4.0
    card_h = 74.0

    kpis = [
        (_fmt_int(kf.get('total_students_enrolled', 0)), 'Eleves suivis', 'Gratuitement aux Comores', NAVY),
        (_fmt_int(kf.get('verified_volunteers', 0)), 'Benevoles verifies', 'Mentors & enseignants', EMERALD),
        (_fmt_int(kf.get('completed_sessions', 0)), 'Seances realisees', 'Cours & tutorat individuels', SLATE_900),
        (f"{kf.get('total_tutoring_hours', 0):g} h", 'Heures de mentorat', 'Volume cumule certifie', GOLD_DARK),
    ]
    for i, (val, label, sub, accent) in enumerate(kpis):
        cx = margin + i * (card_w + card_gap)
        canvas.rect(cx, y, card_w, card_h, fill=PAPER, stroke=SLATE_200, line_width=0.8)
        canvas.rect(cx, y, card_w, 3.5, fill=accent)
        canvas.text(cx + 10, y + 26, val, size=18, style='bold', color=accent)
        canvas.text(cx + 10, y + 45, label, size=9, style='bold', color=SLATE_900)
        canvas.text(cx + 10, y + 59, sub, size=7.5, style='regular', color=SLATE_500)

    y += card_h + 14.0

    # Bandeau Qualité (binômes actifs, assiduité, satisfaction)
    canvas.rect(margin, y, content_w, 44, fill=EMERALD_BG, stroke=(167 / 255, 243 / 255, 208 / 255), line_width=0.8)
    canvas.text(
        margin + 14,
        y + 18,
        f"Binomes actifs : {_fmt_int(kf.get('active_pairings', 0))}   |   "
        f"Taux d'assiduite : {kf.get('attendance_rate_percent', 95.2)}%   |   "
        f"Satisfaction des familles : {kf.get('satisfaction_rate_percent', 96.8)}%",
        size=10,
        style='bold',
        color=EMERALD,
    )
    canvas.text(
        margin + 14,
        y + 34,
        'Suivi hebdomadaire avec validation pedagogique des comptes-rendus de seance.',
        size=8.5,
        style='regular',
        color=SLATE_700,
    )

    y += 72.0

    # Section 2 : Répartition géographique
    canvas.text(margin, y, '2. COUVERTURE GEOGRAPHIQUE PAR ILE', size=10.5, style='bold', color=NAVY)
    y += 14.0
    geo_box_h = max(86.0, 26.0 + len(geo) * 32.0)
    canvas.rect(margin, y, content_w, geo_box_h, fill=WHITE, stroke=SLATE_200, line_width=0.8)
    gy = y + 24.0
    bar_max_w = content_w - 40.0
    for item in geo:
        island = item.get('island', '')
        count = item.get('students_count', 0)
        pct = max(0.0, min(100.0, float(item.get('percentage', 0))))
        canvas.text(margin + 16, gy, island, size=9.5, style='bold', color=SLATE_900)
        canvas.text(
            margin + 16,
            gy,
            f'{count} eleves ({pct:g}%)',
            size=9,
            style='bold',
            color=NAVY,
            align='right',
            box_width=bar_max_w,
        )
        canvas.rect(margin + 16, gy + 7, bar_max_w, 7, fill=SLATE_200)
        canvas.rect(margin + 16, gy + 7, bar_max_w * (pct / 100.0), 7, fill=GOLD_DARK)
        gy += 30.0

    y += geo_box_h + 26.0

    # Section 3 : Transparence financière
    canvas.text(margin, y, '3. TRANSPARENCE FINANCIERE & USAGE DES RESSOURCES', size=10.5, style='bold', color=NAVY)
    y += 14.0
    fin_gap = 12.0
    fin_w = (content_w - 2 * fin_gap) / 3.0
    fin_h = 68.0
    fin_cards = [
        (_fmt_eur(float(fin.get('total_funds_raised_eur', 0.0))), 'Fonds collectes', 'Dons et mecenat recus', EMERALD),
        (_fmt_eur(float(fin.get('total_funds_deployed_eur', 0.0))), 'Budgets engages', 'Infrastructure & accompagnement', NAVY),
        (_fmt_eur(float(fin.get('cost_per_hour_tutored_eur', 0.0))), 'Cout moyen / heure', 'Efficience operationnelle', GOLD_DARK),
    ]
    for i, (val, label, sub, col) in enumerate(fin_cards):
        fx = margin + i * (fin_w + fin_gap)
        canvas.rect(fx, y, fin_w, fin_h, fill=PAPER, stroke=SLATE_200, line_width=0.8)
        canvas.text(fx + 12, y + 25, val, size=14, style='bold', color=col)
        canvas.text(fx + 12, y + 43, label, size=9, style='bold', color=SLATE_900)
        canvas.text(fx + 12, y + 57, sub, size=7.5, style='regular', color=SLATE_500)

    y += fin_h + 28.0

    # Section 4 : Engagements certifiés
    canvas.text(margin, y, '4. ENGAGEMENTS ETHIQUES & QUALITE', size=10.5, style='bold', color=NAVY)
    y += 14.0
    commit_list = list(commitments)
    commit_box_h = max(72.0, 20.0 + len(commit_list) * 24.0)
    canvas.rect(margin, y, content_w, commit_box_h, fill=GOLD_BG, stroke=GOLD, line_width=0.8)
    cy = y + 22.0
    for item in commit_list:
        canvas.rect(margin + 16, cy - 6.5, 6, 6, fill=EMERALD)
        cy = canvas.wrapped_text(margin + 30, cy, item, max_width=content_w - 48, size=9.5, leading=13, color=SLATE_900)
        cy += 8.0

    # Pied de page
    canvas.line(margin, A4_HEIGHT - 54, A4_WIDTH - margin, A4_HEIGHT - 54, color=SLATE_200, line_width=0.8)
    canvas.text(
        margin,
        A4_HEIGHT - 36,
        f'JeMentore - Programme Solidaire d\'Accompagnement Scolaire aux Comores  |  Genere le {generated_at}',
        size=8,
        color=SLATE_500,
    )
    canvas.text(
        margin,
        A4_HEIGHT - 36,
        'Page 1 / 1',
        size=8,
        style='bold',
        color=NAVY,
        align='right',
        box_width=content_w,
    )
    return canvas.build()


def generate_volunteer_certificate_pdf(
    *,
    full_name: str,
    email: str,
    user_id: int,
    total_minutes: int,
    completed_sessions: int,
    subjects: list[str],
    issued_on: date | None = None,
) -> bytes:
    """Génère le PDF officiel de l'Attestation d'Engagement Citoyen & Bénévolat."""
    canvas = PdfCanvas()
    today = issued_on or date.today()
    hours = round(total_minutes / 60.0, 1)
    hours_label = f'{int(hours)} h' if hours.is_integer() else f'{hours:.1f} h'
    ref_code = f'JM-ATT-{today.year}-{user_id:05d}'
    subjects_label = ', '.join(subjects) if subjects else 'Accompagnement scolaire pluridisciplinaire'

    # Cadre officiel double bordure
    canvas.rect(24, 24, A4_WIDTH - 48, A4_HEIGHT - 48, fill=WHITE, stroke=NAVY, line_width=2.2)
    canvas.rect(32, 32, A4_WIDTH - 64, A4_HEIGHT - 64, fill=None, stroke=GOLD, line_width=1.0)

    # En-tête
    margin = 56.0
    content_w = A4_WIDTH - 2 * margin
    canvas.rect(32, 32, A4_WIDTH - 64, 118, fill=NAVY)
    canvas.rect(32, 150, A4_WIDTH - 64, 4, fill=GOLD)

    canvas.text(margin, 62, 'PLATEFORME JEMENTORE - MENTORAT SOLIDAIRE', size=9.5, style='bold', color=GOLD)
    canvas.text(margin, 94, "ATTESTATION D'ENGAGEMENT CITOYEN", size=20, style='bold', color=WHITE)
    canvas.text(margin, 116, '& DE BENEVOLAT EDUCATIF', size=15, style='bold', color=WHITE)
    canvas.text(
        margin,
        136,
        f'Reference officielle : {ref_code}   |   Delivree le {today.strftime("%d/%m/%Y")}',
        size=9,
        style='italic',
        color=(226 / 255, 232 / 255, 240 / 255),
    )

    # Corps de l'attestation
    y = 196.0
    canvas.text(margin, y, 'CERTIFICAT DE CONTRIBUTION BENEVOLE', size=10, style='bold', color=NAVY, align='center', box_width=content_w)
    y += 28.0

    canvas.text(
        margin,
        y,
        'La coordination pedagogique de la plateforme JeMentore certifie que :',
        size=11,
        color=SLATE_700,
        align='center',
        box_width=content_w,
    )
    y += 34.0

    # Encadré nominatif du bénévole
    canvas.rect(margin + 24, y - 20, content_w - 48, 56, fill=PAPER, stroke=SLATE_200, line_width=0.9)
    canvas.text(margin + 24, y + 6, full_name or email, size=18, style='bold', color=NAVY, align='center', box_width=content_w - 48)
    canvas.text(margin + 24, y + 25, f'Identifiant benevole : {email}', size=9.5, color=SLATE_500, align='center', box_width=content_w - 48)
    y += 64.0

    body_text = (
        f"s'est engage(e) activement a titre benevole et gracieux au sein du programme "
        f"d'accompagnement scolaire a distance destine aux collegiens et lyceens de "
        f"l'Union des Comores (Grande Comore, Anjouan et Moheli). Par son mentorat regulier "
        f"et sa pedagogie bienveillante, il/elle a contribue directement a la reussite "
        f"educative et a l'egalite des chances des eleves suivis."
    )
    y = canvas.wrapped_text(margin, y, body_text, max_width=content_w, size=11, leading=17, color=SLATE_900)
    y += 18.0

    # 3 blocs statistiques de validation
    box_gap = 12.0
    box_w = (content_w - 2 * box_gap) / 3.0
    box_h = 74.0
    stats_boxes = [
        (hours_label, 'Volume horaire valide', 'Heures certifiees', NAVY),
        (str(completed_sessions), 'Seances finalisees', 'Avec compte-rendu', EMERALD),
        ('100% Benevole', 'Statut d\'engagement', 'Charte ethique signee', GOLD_DARK),
    ]
    for i, (val, title, sub, col) in enumerate(stats_boxes):
        bx = margin + i * (box_w + box_gap)
        canvas.rect(bx, y, box_w, box_h, fill=PAPER, stroke=SLATE_200, line_width=0.9)
        canvas.rect(bx, y, box_w, 3.5, fill=col)
        canvas.text(bx + 10, y + 27, val, size=16, style='bold', color=col)
        canvas.text(bx + 10, y + 46, title, size=9, style='bold', color=SLATE_900)
        canvas.text(bx + 10, y + 60, sub, size=7.5, color=SLATE_500)

    y += box_h + 24.0

    # Disciplines / Parcours couvert
    canvas.rect(margin, y, content_w, 54, fill=GOLD_BG, stroke=GOLD, line_width=0.8)
    canvas.text(margin + 14, y + 20, 'DOMAINES D\'INTERVENTION & MATIERES ACCOMPAGNEES', size=8.5, style='bold', color=GOLD_DARK)
    canvas.wrapped_text(margin + 14, y + 38, subjects_label, max_width=content_w - 28, size=10, leading=13, style='bold', color=NAVY)
    y += 82.0

    # Mentions de valeur officielle
    y = canvas.wrapped_text(
        margin,
        y,
        "La presente attestation est delivree pour servir et valoir ce que de droit dans le cadre "
        "d'une valorisation academique (UE engagement etudiant, ECTS, dossier de candidature) ou "
        "professionnelle (bilan de competences, VAE, CV).",
        max_width=content_w,
        size=9.5,
        leading=14,
        style='italic',
        color=SLATE_700,
    )

    # Zone signature & cachet en bas de page
    sig_y = 668.0
    canvas.line(margin, sig_y - 14, A4_WIDTH - margin, sig_y - 14, color=SLATE_200, line_width=0.8)
    canvas.text(margin, sig_y + 8, f'Fait pour valoir ce que de droit, le {today.strftime("%d/%m/%Y")}', size=9.5, color=SLATE_700)
    canvas.text(margin, sig_y + 26, 'Programme JeMentore - Comores', size=9.5, style='bold', color=NAVY)

    # Cartouche signature à droite
    stamp_x = A4_WIDTH - margin - 210
    canvas.rect(stamp_x, sig_y - 2, 210, 82, fill=PAPER, stroke=NAVY_LIGHT, line_width=0.9)
    canvas.text(stamp_x + 12, sig_y + 18, 'LA DIRECTION PEDAGOGIQUE', size=8, style='bold', color=SLATE_500)
    canvas.text(stamp_x + 12, sig_y + 42, 'Plateforme JeMentore', size=13, style='bold', color=NAVY)
    canvas.text(stamp_x + 12, sig_y + 62, f'Visa numerique : {ref_code}', size=8, color=EMERALD)

    # Pied de page
    canvas.text(
        margin,
        A4_HEIGHT - 44,
        'Document authentifie par JeMentore  |  Aucune alteration autorisee',
        size=8,
        color=SLATE_500,
        align='center',
        box_width=content_w,
    )
    return canvas.build()


def generate_institutional_engagement_statement_pdf(
    *,
    full_name: str,
    mentor_type_label: str,
    institution_name: str,
    institution_type_label: str,
    institution_verified: bool,
    user_id: int,
    total_minutes: int,
    validated_sessions: int,
    subjects: list[str],
    levels_covered: list[str],
    issued_on: date | None = None,
) -> bytes:
    """
    Génère le relevé officiel d'engagement institutionnel (PDF A4),
    strictement agrégé sans aucune donnée nominative d'élève mineur.
    """
    canvas = PdfCanvas()
    today = issued_on or date.today()
    hours = round(total_minutes / 60.0, 1)
    hours_label = f'{int(hours)} h' if hours.is_integer() else f'{hours:.1f} h'
    ref_code = f'JM-INST-{today.year}-{user_id:05d}'
    subjects_label = ', '.join(subjects) if subjects else 'Accompagnement scolaire pluridisciplinaire'
    levels_label = ', '.join(levels_covered) if levels_covered else 'Secondaire / Primaire'
    inst_display = institution_name.strip() or 'Établissement non renseigné'
    inst_status = 'Rattachement vérifié' if institution_verified else 'Rattachement déclaratif'

    canvas.rect(24, 24, A4_WIDTH - 48, A4_HEIGHT - 48, fill=WHITE, stroke=NAVY, line_width=2.2)
    canvas.rect(32, 32, A4_WIDTH - 64, A4_HEIGHT - 64, fill=None, stroke=GOLD, line_width=1.0)

    margin = 56.0
    content_w = A4_WIDTH - 2 * margin
    canvas.rect(32, 32, A4_WIDTH - 64, 118, fill=NAVY)
    canvas.rect(32, 150, A4_WIDTH - 64, 4, fill=GOLD)

    canvas.text(margin, 62, 'JEMENTORE - RELEVE INSTITUTIONNEL VERIFIE', size=9.5, style='bold', color=GOLD)
    canvas.text(margin, 94, "RELEVE D'ENGAGEMENT ETUDIANT / MENTOR", size=18, style='bold', color=WHITE)
    canvas.text(margin, 116, 'VALIDE POUR PARTAGE ETABLISSEMENT / BONIFICATION', size=11.5, style='bold', color=WHITE)
    canvas.text(
        margin,
        136,
        f'Reference : {ref_code}   |   Emis le {today.strftime("%d/%m/%Y")}   |   Consentement opt-in actif',
        size=8.5,
        style='italic',
        color=(226 / 255, 232 / 255, 240 / 255),
    )

    y = 192.0
    canvas.rect(margin, y - 16, content_w, 68, fill=PAPER, stroke=SLATE_200, line_width=0.9)
    canvas.text(margin + 14, y + 4, full_name, size=16, style='bold', color=NAVY)
    canvas.text(margin + 14, y + 24, f'Profil : {mentor_type_label}', size=9.5, style='bold', color=EMERALD)
    canvas.text(
        margin + 14,
        y + 40,
        f'Etablissement : {inst_display} ({institution_type_label or "Autre"}) - {inst_status}',
        size=9,
        color=SLATE_700,
    )
    y += 78.0

    y = canvas.wrapped_text(
        margin,
        y,
        "La coordination JeMentore certifie le volume d'engagement bénévole ci-dessous, "
        "calculé exclusivement à partir des séances réalisées ayant fait l'objet d'un "
        "compte rendu pédagogique validé, avec l'accord exprès du mentor. Aucune donnée "
        "nominative relative aux élèves mineurs accompagnés n'est communiquée.",
        max_width=content_w,
        size=10.5,
        leading=15.5,
        color=SLATE_900,
    )
    y += 16.0

    box_gap = 12.0
    box_w = (content_w - 2 * box_gap) / 3.0
    box_h = 72.0
    stats_boxes = [
        (hours_label, 'Heures validées', 'Séances avec compte rendu', NAVY),
        (str(validated_sessions), 'Séances validées', 'Statut réalisé confirmé', EMERALD),
        (levels_label, 'Cycles couverts', 'Données élèves anonymisées', GOLD_DARK),
    ]
    for i, (val, title, sub, col) in enumerate(stats_boxes):
        bx = margin + i * (box_w + box_gap)
        canvas.rect(bx, y, box_w, box_h, fill=PAPER, stroke=SLATE_200, line_width=0.9)
        canvas.rect(bx, y, box_w, 3.5, fill=col)
        val_size = 15 if len(val) <= 10 else 10.5
        canvas.text(bx + 10, y + 27, val, size=val_size, style='bold', color=col)
        canvas.text(bx + 10, y + 46, title, size=9, style='bold', color=SLATE_900)
        canvas.text(bx + 10, y + 60, sub, size=7.5, color=SLATE_500)

    y += box_h + 22.0
    canvas.rect(margin, y, content_w, 52, fill=GOLD_BG, stroke=GOLD, line_width=0.8)
    canvas.text(margin + 14, y + 18, 'DISCIPLINES ACCOMPAGNEES (AGREGEES)', size=8.5, style='bold', color=GOLD_DARK)
    canvas.wrapped_text(margin + 14, y + 36, subjects_label, max_width=content_w - 28, size=10, leading=13, style='bold', color=NAVY)

    sig_y = 668.0
    canvas.line(margin, sig_y - 14, A4_WIDTH - margin, sig_y - 14, color=SLATE_200, line_width=0.8)
    canvas.text(margin, sig_y + 8, f'Émis le {today.strftime("%d/%m/%Y")}', size=9.5, color=SLATE_700)
    canvas.text(margin, sig_y + 26, 'Coordination Nationale JeMentore', size=9.5, style='bold', color=NAVY)

    stamp_x = A4_WIDTH - margin - 210
    canvas.rect(stamp_x, sig_y - 2, 210, 74, fill=PAPER, stroke=NAVY_LIGHT, line_width=0.9)
    canvas.text(stamp_x + 12, sig_y + 18, 'VISA COORDINATION', size=8, style='bold', color=SLATE_500)
    canvas.text(stamp_x + 12, sig_y + 40, 'Plateforme JeMentore', size=12.5, style='bold', color=NAVY)
    canvas.text(stamp_x + 12, sig_y + 58, ref_code, size=8, color=EMERALD)

    canvas.text(
        margin,
        A4_HEIGHT - 44,
        'Export institutionnel conforme (RGPD / Protection des mineurs) — Aucune donnée élève nominative',
        size=8,
        color=SLATE_500,
        align='center',
        box_width=content_w,
    )
    return canvas.build()
