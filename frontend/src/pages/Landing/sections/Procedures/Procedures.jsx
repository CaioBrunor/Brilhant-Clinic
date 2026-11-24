import { useCallback, useLayoutEffect, useReducer, useRef } from 'react'
import { GlowCard } from '../../../../components/GlowCard/GlowCard.jsx'
import { shapeKindForIndex } from '../../../../components/MaskedImageReveal/shapes.js'
import { MaskedImageReveal } from '../../../../components/MaskedImageReveal/MaskedImageReveal.jsx'
import { SectionHeading } from '../../../../components/SectionHeading/SectionHeading.jsx'
import { proceduresCopy } from '../../../../content/landing.js'
import { procedureCategories } from '../../../../content/procedures.js'
import { useMediaQuery } from '../../../../hooks/useMediaQuery.js'
import { usePrefersReducedMotion } from '../../../../hooks/usePrefersReducedMotion.js'
import { usePreloadImages } from '../../../../hooks/usePreloadImages.js'
import { useReveal } from '../../../../hooks/useReveal.js'
import { revealProps } from '../../../../utils/reveal.js'
import { initialTabsState, nextIndexForKey, tabsReducer } from './procedureTabs.js'
import './Procedures.css'

// Os procedimentos em uma só sequência, para numerar e alternar o card.
const items = procedureCategories.flatMap((category) =>
  category.items.map((item) => ({ ...item, categoryId: category.id })),
)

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
const tabId = (item) => `procedimento-aba-${item.slug}`

/** O nome quebra em duas linhas no primeiro espaço: "Design / de sorriso". */
function splitName(name) {
  const firstSpace = name.indexOf(' ')

  return firstSpace === -1 ? [name] : [name.slice(0, firstSpace), name.slice(firstSpace + 1)]
}

/** Número e nome do procedimento, iguais nas abas (lado a lado) e no acordeão (celular). */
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
function ProcedureCard({ item, index, restartToken, loop, onCyclePause, nameAs: Name = 'h3', ...rest }) {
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
  const [state, dispatch] = useReducer(tabsReducer, initialTabsState)
  const rootRef = useRef(null)
  const tabRefs = useRef([])
  const lastPointerRef = useRef(null)
  const anchorRef = useRef(null)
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

  const rememberPointer = (event) => {
    lastPointerRef.current = { x: event.clientX, y: event.clientY }
  }

  const movedSinceLast = (event) => {
    const last = lastPointerRef.current

    return !last || last.x !== event.clientX || last.y !== event.clientY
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
            tabIndex={selected ? 0 : -1}
            onClick={() => select(index)}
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
  // região logo depois. Sempre há um aberto; o aberto não fecha (aria-disabled).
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
                aria-disabled={open || undefined}
                onClick={() => {
                  if (!open) {
                    openItem(index)
                  }
                }}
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
      className="section procedures"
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
