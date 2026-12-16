/*
 * Regiões clicáveis do rosto do agendamento (FaceMap): só dados, sem JSX. As regiões ficam sobre a
 * imagem `src/assets/rosto/rosto-agendamento-*.{avif,webp}` (ilustração original gerada por IA; ver
 * docs/decisoes-tecnicas.md, item 30 e scripts/generate-face-image.py), e a imagem é quem desenha o
 * rosto. O componente em React desenha as regiões por cima; cores, estados e rótulos ficam no CSS
 * dele (docs/design-area-do-paciente.md, seção 4.12).
 *
 * Coordenadas no espaço do `viewBox` (800 x 1040), as do recorte da imagem. O eixo do rosto é
 * x = 400. Se o recorte do script mudar, estas coordenadas precisam acompanhar.
 */

export const FACE_MAP_VIEW_BOX = '0 0 800 1040'
export const FACE_MAP_SIZE = { width: 800, height: 1040 }

/*
 * Imagem do rosto: `src/assets/rosto/{prefix}-{largura}.{avif,webp}`, nas três larguras de `widths`.
 * `sizes` segue a largura do rosto no painel (17 rem; 15 rem em 80 rem ou mais). O texto
 * alternativo é vazio de propósito: a lista de regiões descreve tudo.
 */
export const FACE_MAP_IMAGE = {
  width: 800,
  height: 1040,
  widths: [800, 560, 400],
  prefix: 'rosto-agendamento',
  sizes: '(min-width: 80rem) 15rem, 17rem',
}

/*
 * Regiões. A chave é a do catálogo fixo da clínica.
 * - name: nome em pt-BR (o mesmo texto do catálogo).
 * - paths: a(s) área(s) da região (dois caminhos quando o rosto tem os dois lados; os dois valem
 *   uma região só, uma escolha só, uma marca só).
 * - anchor: ponto, no viewBox, da marca de escolhida (check) e do rótulo com o nome. Em regiões de
 *   dois lados é o lado esquerdo de quem olha.
 * - placement: de que lado da âncora o rótulo abre, 'above' (acima) ou 'below' (abaixo), para não
 *   cobrir a própria região nem os olhos.
 * - hitStroke: largura, em pixels de TELA, de um contorno invisível somado à área clicável
 *   (`vector-effect: non-scaling-stroke`), para as regiões pequenas chegarem perto de 44 px no
 *   toque. 0 = a própria área já basta.
 */
export const FACE_MAP_REGIONS = {
  pescoco: {
    name: 'Pescoço',
    paths: [
      'M252 808 C290 842 340 868 400 872 C460 868 510 842 548 808 C552 860 556 900 560 940 C500 976 300 976 240 940 C244 900 248 860 252 808 Z',
    ],
    anchor: { x: 400, y: 920 },
    placement: 'above',
    hitStroke: 0,
  },
  testa: {
    name: 'Testa',
    paths: [
      'M400 222 C322 222 244 256 220 322 C214 346 246 372 310 376 C350 378 450 378 490 376 C554 372 586 346 580 322 C556 256 478 222 400 222 Z',
    ],
    anchor: { x: 400, y: 304 },
    placement: 'above',
    hitStroke: 0,
  },
  mandibula: {
    name: 'Mandíbula',
    paths: [
      'M194 674 C200 714 218 750 248 786 C270 810 298 828 322 838 C332 820 332 808 324 802 C300 794 284 780 272 764 C252 738 236 708 230 676 C224 664 200 662 194 674 Z',
      'M606 674C600 714 582 750 552 786C530 810 502 828 478 838C468 820 468 808 476 802C500 794 516 780 528 764C548 738 564 708 570 676C576 664 600 662 606 674Z',
    ],
    anchor: { x: 262, y: 752 },
    placement: 'below',
    hitStroke: 12,
  },
  'macas-do-rosto': {
    name: 'Maçãs do rosto',
    paths: [
      'M204 604 C202 580 228 564 262 564 C292 564 318 578 318 600 C316 622 302 638 278 648 C248 658 208 642 204 604 Z',
      'M596 604C598 580 572 564 538 564C508 564 482 578 482 600C484 622 498 638 522 648C552 658 592 642 596 604Z',
    ],
    anchor: { x: 258, y: 600 },
    placement: 'below',
    hitStroke: 0,
  },
  nariz: {
    name: 'Nariz',
    paths: [
      'M386 472 C386 510 380 548 366 580 C356 598 342 606 342 622 C344 640 366 650 400 650 C434 650 456 640 458 622 C458 606 444 598 434 580 C420 548 414 510 414 472 C408 466 392 466 386 472 Z',
    ],
    anchor: { x: 400, y: 566 },
    placement: 'below',
    hitStroke: 0,
  },
  boca: {
    name: 'Boca e lábios',
    paths: [
      'M302 700 C330 686 372 682 400 690 C428 682 470 686 498 700 C480 735 448 756 400 756 C352 756 320 735 302 700 Z',
    ],
    anchor: { x: 400, y: 722 },
    placement: 'below',
    hitStroke: 0,
  },
  queixo: {
    name: 'Queixo',
    paths: [
      'M332 790 C362 774 438 774 468 790 C470 822 446 850 400 852 C354 850 330 822 332 790 Z',
    ],
    anchor: { x: 400, y: 818 },
    placement: 'below',
    hitStroke: 12,
  },
  olheiras: {
    name: 'Olheiras',
    paths: [
      'M236 500 C260 520 316 522 338 502 C346 524 332 546 298 550 C262 552 238 534 236 500 Z',
      'M564 500C540 520 484 522 462 502C454 524 468 546 502 550C538 552 562 534 564 500Z',
    ],
    anchor: { x: 294, y: 536 },
    placement: 'below',
    hitStroke: 12,
  },
  'pes-de-galinha': {
    name: 'Pés de galinha',
    paths: [
      'M214 462 C204 444 182 442 172 458 C164 476 166 504 178 524 C194 524 206 508 212 490 C216 478 216 470 214 462 Z',
      'M586 462C596 444 618 442 628 458C636 476 634 504 622 524C606 524 594 508 588 490C584 478 584 470 586 462Z',
    ],
    anchor: { x: 190, y: 486 },
    placement: 'above',
    hitStroke: 24,
  },
  'bigode-chines': {
    name: 'Bigode chinês',
    paths: [
      'M336 624 C318 636 298 654 284 674 C278 684 280 694 288 698 C298 700 306 690 312 676 C322 660 334 648 346 638 C352 630 346 622 336 624 Z',
      'M464 624C482 636 502 654 516 674C522 684 520 694 512 698C502 700 494 690 488 676C478 660 466 648 454 638C448 630 454 622 464 624Z',
    ],
    anchor: { x: 302, y: 668 },
    placement: 'below',
    hitStroke: 24,
  },
  glabela: {
    name: 'Entre as sobrancelhas',
    paths: [
      'M370 424 C370 404 384 392 400 392 C416 392 430 404 430 424 C430 444 416 458 400 458 C384 458 370 444 370 424 Z',
    ],
    anchor: { x: 400, y: 426 },
    placement: 'above',
    hitStroke: 28,
  },
}

/*
 * Ordem de pintura das regiões: as grandes primeiro e as pequenas por último. Assim o contorno
 * invisível de uma região pequena (glabela, bigode chinês, pés de galinha) vence a vizinha grande
 * quando os dois se sobrepõem. O CSS e o componente devem desenhar nesta ordem.
 */
export const FACE_MAP_PAINT_ORDER = [
  'pescoco',
  'testa',
  'mandibula',
  'macas-do-rosto',
  'nariz',
  'boca',
  'queixo',
  'olheiras',
  'pes-de-galinha',
  'bigode-chines',
  'glabela',
]
