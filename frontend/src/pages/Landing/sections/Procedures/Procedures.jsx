import { ArrowRight, Plus } from 'lucide-react'
import { useCallback, useLayoutEffect, useReducer, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { GlowCard } from '../../../../components/GlowCard/GlowCard.jsx'
import { shapeKindForIndex } from '../../../../components/MaskedImageReveal/shapes.js'
import { MaskedImageReveal } from '../../../../components/MaskedImageReveal/MaskedImageReveal.jsx'
import { SectionHeading } from '../../../../components/SectionHeading/SectionHeading.jsx'
import { proceduresCopy } from '../../../../content/landing.js'
import { routes } from '../../../../content/navigation.js'
import { procedureCategories, procedures as items } from '../../../../content/procedures.js'
import { useMediaQuery } from '../../../../hooks/useMediaQuery.js'
import { usePrefersReducedMotion } from '../../../../hooks/usePrefersReducedMotion.js'
import { usePreloadImages } from '../../../../hooks/usePreloadImages.js'
import { useReveal } from '../../../../hooks/useReveal.js'
import { revealProps } from '../../../../utils/reveal.js'
import { recallProcedure, rememberProcedure } from './procedureMemory.js'
import { initialTabsState, nextIndexForKey, tabsReducer } from './procedureTabs.js'
import './Procedures.css'

// Posição do primeiro item de cada categoria na sequência.
const groups = procedureCategories.map((category, groupIndex) => ({
  ...category,
  start: procedureCategories
    .slice(0, groupIndex)
    .reduce((total, previous) => total + previous.items.length, 0),
}))

// As imagens, carregadas quando a seção chega perto da tela.
const imageUrls = items.map((item) => item.image)

// Mesmo ponto de quebra do CSS: a partir dele, lista e card ficam lado a lado.
const SIDE_BY_SIDE = '(min-width: 64rem)'

const PANEL_ID = 'procedimento-painel'
// A frase "ative de novo para abrir a página" descreve o item escolhido (aria-describedby), em vez
// de entrar no nome dele: o nome também nomeia o card (aria-labelledby) e não deve levar a frase.
const OPEN_PAGE_HINT_ID = 'procedimento-abrir-pagina'
const tabId = (item) => `procedimento-aba-${item.slug}`

/**
 * Índice do procedimento a reabrir ao voltar da página dele, ou null. Vale primeiro o que esta
 * entrada do histórico guardou ao sair (inclusive voltar, avançar e voltar de novo) e, depois, o
 * procedimento que o link "Voltar aos procedimentos" trouxe no estado da navegação.
 */
function restoredIndex(location) {
  const remembered = recallProcedure(location.key, items.length)

  if (remembered !== null) {
    return remembered
  }

  const fromLink = items.findIndex((item) => item.slug === location.state?.procedure)

  return fromLink === -1 ? null : fromLink
}

/** Ao voltar da página de um procedimento, a lista reabre nele e a troca automática fica parada. */
function initialState(location) {
  const restored = restoredIndex(location)

  return restored === null ? initialTabsState : { ...initialTabsState, index: restored, autoplay: false }
}

/** O nome quebra em duas linhas no primeiro espaço: "Design / de sorriso". */
function splitName(name) {
  const firstSpace = name.indexOf(' ')

  return firstSpace === -1 ? [name] : [name.slice(0, firstSpace), name.slice(firstSpace + 1)]
}

/**
 * Número, nome e sinal de toque do procedimento, iguais nas abas (lado a lado) e no acordeão
 * (celular). O círculo diz o que o próximo clique faz: o `+` mostra o card; a seta, no item
 * escolhido, abre a página (o CSS troca os dois pelo estado da aba ou do botão).
 */
function ProcedureLabel({ item, index }) {
  const [firstLine, secondLine] = splitName(item.name)

  return (
    <>
      <span className="procedures__number" aria-hidden="true">
        {String(index + 1).padStart(2, '0')}
      </span>
      <span className="procedures__name">
        <span className="procedures__name-line">{firstLine}</span>
        {secondLine && (
          <>
            {' '}
            <span className="procedures__name-line">{secondLine}</span>
          </>
        )}
      </span>
      <span className="procedures__cue" aria-hidden="true">
        <Plus className="procedures__cue-plus" strokeWidth={1.25} />
        <ArrowRight className="procedures__cue-arrow" strokeWidth={1.25} />
      </span>
      {/* Só para leitores de tela, fora do nome visível (que quebra em duas linhas e leva o degradê). */}
      {item.detail && (
        <>
          {' '}
          <span className="visually-hidden">({item.detail})</span>
        </>
      )}
    </>
  )
}

/**
 * O card do procedimento: a imagem que se revela por formas animadas e o texto. No acordeão o
 * nome já é o título do item, então ali o nome do card não é um título (`nameAs="p"`).
 */
function ProcedureCard({
  item,
  index,
  restartToken,
  loop,
  onCyclePause,
  onOpenPage,
  nameAs: Name = 'h3',
  ...rest
}) {
  return (
    <GlowCard className="procedures__card" {...rest}>
      <MaskedImageReveal
        className="procedures__image"
        src={item.image}
        title={item.imageAlt}
        shape={shapeKindForIndex(index)}
        restartToken={restartToken}
        loop={loop}
        onCyclePause={onCyclePause}
      />
      <div className="procedures__card-body">
        <p className="procedures__card-category">
          {proceduresCopy.categoryLabels[item.categoryId]}
        </p>
        <Name className="procedures__card-name">
          {item.name}
          {item.detail && <span className="procedures__card-detail"> ({item.detail})</span>}
        </Name>
        <p className="procedures__card-description">{item.description}</p>
        <Link
          className="procedures__card-link"
          to={routes.procedure(item.slug)}
          onClick={() => onOpenPage(index)}
        >
          {proceduresCopy.detailsLink}
          <ArrowRight aria-hidden="true" strokeWidth={1.25} />
        </Link>
      </div>
    </GlowCard>
  )
}

/**
 * Procedimentos. Lado a lado (desktop), abas: a lista à esquerda e o card fixo ao lado, que
 * troca sozinho até o usuário escolher um item. Em coluna única (celular e tablet em pé),
 * acordeão: o card abre logo abaixo do item tocado, entre os nomes (pedido do usuário em
 * 2026-11-19), sem troca automática, que faria a lista pular sob o dedo.
 */
export function Procedures() {
  const location = useLocation()
  const [state, dispatch] = useReducer(tabsReducer, location, initialState)
  const navigate = useNavigate()
  const rootRef = useRef(null)
  const tabRefs = useRef([])
  const lastPointerRef = useRef(null)
  const anchorRef = useRef(null)
  const pressRef = useRef(null)
  const reducedMotion = usePrefersReducedMotion()
  // Sem matchMedia (testes), vale o desktop.
  const sideBySide = useMediaQuery(SIDE_BY_SIDE, true)
  useReveal(rootRef)
  usePreloadImages(imageUrls, rootRef)

  const active = items[state.index]

  const advance = useCallback(() => dispatch({ type: 'advance', count: items.length }), [])
  const select = (index) => dispatch({ type: 'select', index })

  // Acordeão: ao abrir um item, o que estava aberto acima dele fecha e a lista sobe. Guarda
  // onde o item tocado estava na tela para, depois da troca, devolvê-lo ao mesmo lugar.
  const openItem = (index) => {
    anchorRef.current = { index, top: tabRefs.current[index]?.getBoundingClientRect().top ?? 0 }
    select(index)
  }

  useLayoutEffect(() => {
    const anchor = anchorRef.current
    anchorRef.current = null
    const button = anchor ? tabRefs.current[anchor.index] : null

    if (!button) {
      return
    }

    const drift = button.getBoundingClientRect().top - anchor.top
    if (drift !== 0) {
      // Na hora, sem animação: a página tem `scroll-behavior: smooth` (base.css), e uma
      // correção animada seria atropelada pela rolagem seguinte, com o item pulando sob o dedo.
      const root = document.documentElement
      const previous = root.style.scrollBehavior
      root.style.scrollBehavior = 'auto'
      window.scrollBy(0, drift)
      root.style.scrollBehavior = previous
    }

    // E traz o card aberto à vista, se ele descer além da tela.
    button.closest('li')?.scrollIntoView?.({
      block: 'nearest',
      behavior: reducedMotion ? 'auto' : 'smooth',
    })
  }, [state.index, reducedMotion])

  // A entrada do histórico guarda o item de onde a pessoa saiu: no voltar do navegador, a lista
  // reabre nele. Uma entrada nova (logo, link do menu) tem outra chave e começa pelo primeiro.
  const rememberExit = (index) => rememberProcedure(location.key, index)

  // Segundo clique no item já escolhido: a página do procedimento.
  const openPage = (item, index) => {
    rememberExit(index)
    navigate(routes.procedure(item.slug))
  }

  // Nas abas, o foco seleciona o item, e num toque ele chega antes do clique: no clique o item
  // já pareceria escolhido e o primeiro toque abriria a página. Por isso a pergunta "o item já
  // estava escolhido?" é respondida no pressionar, que vem antes do foco. Pelo teclado (Enter
  // gera um clique sem ponteiro, `detail` 0), vale o estado atual.
  const handlePress = (index) => {
    pressRef.current = { index, selected: index === state.index }
  }

  const handleTabClick = (event, item, index) => {
    const press = pressRef.current
    pressRef.current = null
    const wasSelected =
      event.detail > 0 && press?.index === index ? press.selected : index === state.index

    if (wasSelected) {
      openPage(item, index)
    } else {
      select(index)
    }
  }

  const rememberPointer = (event) => {
    lastPointerRef.current = { x: event.clientX, y: event.clientY }
  }

  // Sem posição anterior conhecida, não houve movimento a comparar: vale como "não mexeu". É o
  // caso de uma lista recém-montada sob um mouse parado (voltar da página do procedimento com
  // o ponteiro sobre ela). O primeiro movimento de verdade seleciona.
  const movedSinceLast = (event) => {
    const last = lastPointerRef.current

    return last !== null && (last.x !== event.clientX || last.y !== event.clientY)
  }

  // Passar o mouse seleciona, mas só com movimento real do ponteiro. Quando a página rola
  // sob um mouse parado, o navegador dispara a entrada no item que passou por baixo, na
  // mesma posição do ponteiro, e isso trocaria a seleção sozinha.
  const handlePointerEnter = (event, index) => {
    if (event.pointerType !== 'mouse') {
      return
    }

    const moved = movedSinceLast(event)
    rememberPointer(event)

    if (moved) {
      select(index)
    }
  }

  // Depois dessa entrada ignorada, basta mexer o mouse sobre o item para escolhê-lo.
  // A lista registra a nova posição em seguida (onPointerMove dela, na propagação).
  const handlePointerMove = (event, index) => {
    if (event.pointerType === 'mouse' && movedSinceLast(event)) {
      select(index)
    }
  }

  const handleKeyDown = (event, index) => {
    const target = nextIndexForKey(event.key, index, items.length)

    if (target !== null) {
      event.preventDefault()
      // O foco chega ao item e a seleção o acompanha (onFocus).
      tabRefs.current[target]?.focus()
    }
  }

  const keepRef = (index) => (element) => {
    tabRefs.current[index] = element
  }

  const renderTabs = (category) => (
    <div
      role="tablist"
      aria-orientation="vertical"
      aria-labelledby={`procedimentos-${category.id}`}
      className="procedures__tablist"
    >
      {category.items.map((item, itemIndex) => {
        const index = category.start + itemIndex
        const selected = index === state.index

        return (
          <button
            key={item.slug}
            ref={keepRef(index)}
            id={tabId(item)}
            type="button"
            role="tab"
            className="procedures__tab"
            aria-selected={selected}
            aria-controls={PANEL_ID}
            aria-describedby={selected ? OPEN_PAGE_HINT_ID : undefined}
            tabIndex={selected ? 0 : -1}
            onPointerDown={() => handlePress(index)}
            onClick={(event) => handleTabClick(event, item, index)}
            onFocus={() => select(index)}
            onPointerEnter={(event) => handlePointerEnter(event, index)}
            onPointerMove={(event) => handlePointerMove(event, index)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            <ProcedureLabel item={item} index={index} />
          </button>
        )
      })}
    </div>
  )

  // Padrão de acordeão (WAI-ARIA APG): botão com aria-expanded dentro de um título, e a
  // região logo depois. Sempre há um aberto; tocar no aberto abre a página do procedimento.
  const renderAccordion = (category) => (
    <ul
      role="list"
      aria-labelledby={`procedimentos-${category.id}`}
      className="procedures__accordion"
    >
      {category.items.map((item, itemIndex) => {
        const index = category.start + itemIndex
        const open = index === state.index

        return (
          <li key={item.slug} className="procedures__item">
            <h3 className="procedures__item-heading">
              <button
                ref={keepRef(index)}
                id={tabId(item)}
                type="button"
                className="procedures__tab"
                aria-expanded={open}
                aria-controls={open ? PANEL_ID : undefined}
                aria-describedby={open ? OPEN_PAGE_HINT_ID : undefined}
                onClick={() => (open ? openPage(item, index) : openItem(index))}
              >
                <ProcedureLabel item={item} index={index} />
              </button>
            </h3>
            {open && (
              <div className="procedures__visual procedures__visual--inline">
                <ProcedureCard
                  as="section"
                  id={PANEL_ID}
                  aria-labelledby={tabId(item)}
                  item={items[index]}
                  index={index}
                  restartToken={state.restartToken}
                  loop={false}
                  onOpenPage={rememberExit}
                  nameAs="p"
                />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )

  return (
    <section
      ref={rootRef}
      id="procedimentos"
      className="section section--divided procedures"
      data-surface="dark"
      aria-labelledby="procedimentos-rotulo"
      tabIndex={-1}
    >
      <div className="container">
        <div className="procedures__stage">
          <div className="procedures__main">
            <div {...revealProps('up')}>
              <SectionHeading
                id="procedimentos"
                eyebrow={proceduresCopy.eyebrow}
                title={proceduresCopy.title}
                lead={proceduresCopy.lead}
              />
            </div>

            <div className="procedures__body">
              {/* Duas frases, e o CSS mostra a do ponteiro do aparelho: a outra fica fora da tela e da leitura. */}
              <p className="procedures__hint" {...revealProps('up')}>
                <span className="procedures__hint-touch">{proceduresCopy.hint.touch}</span>
                <span className="procedures__hint-mouse">{proceduresCopy.hint.mouse}</span>
              </p>
              {/* `hidden`: só descreve o item escolhido (aria-describedby), sem texto solto na leitura. */}
              <p id={OPEN_PAGE_HINT_ID} hidden>
                {proceduresCopy.openPageHint}
              </p>

              <div
                className="procedures__lists"
                onPointerMove={sideBySide ? rememberPointer : undefined}
              >
                {groups.map((category, categoryIndex) => (
                  <div
                    key={category.id}
                    className="procedures__group"
                    {...revealProps('left', categoryIndex)}
                  >
                    <p id={`procedimentos-${category.id}`} className="procedures__group-label">
                      {proceduresCopy.categoryLabels[category.id]}
                    </p>
                    {sideBySide ? renderTabs(category) : renderAccordion(category)}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {sideBySide && (
            <div className="procedures__aside">
              <div className="procedures__visual" {...revealProps('right', 1)}>
                <ProcedureCard
                  role="tabpanel"
                  id={PANEL_ID}
                  aria-labelledby={tabId(active)}
                  tabIndex={0}
                  item={active}
                  index={state.index}
                  restartToken={state.restartToken}
                  loop={state.autoplay}
                  onCyclePause={advance}
                  onOpenPage={rememberExit}
                />
              </div>
            </div>
          )}

          {/* Dentro da grade: no desktop fica sob a lista, e a coluna do card desce ao lado. */}
          <p className="procedures__note" {...revealProps('up')}>
            {proceduresCopy.evaluationNote}
          </p>
        </div>
      </div>
    </section>
  )
}
