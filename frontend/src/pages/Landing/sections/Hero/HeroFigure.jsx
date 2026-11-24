import { useEffect, useRef, useState } from 'react'
import figure1456 from '../../../../assets/hero/figura-dourada-mao-1456.webp'
import figure910 from '../../../../assets/hero/figura-dourada-mao-910.webp'
import maskUrl from '../../../../assets/hero/figura-dourada-cabelo.png'
import { usePrefersReducedMotion } from '../../../../hooks/usePrefersReducedMotion.js'
import {
  canAnimateFigure,
  createFrameHealth,
  createFrameLoop,
  createHeroMotion,
  FIGURE_START_DELAY_MS,
  HEALTH_GRACE_MS,
  isWebGLAvailable,
  lightLevelFromOpacities,
} from './heroMotion.js'
import { raysAt } from './heroRays.js'

async function loadMask() {
  const mask = new Image()
  mask.src = maskUrl
  await mask.decode()

  return mask
}

/** Aplica às camadas de raios o balanço do instante (só transform e opacidade). */
function applyRays(layers, rays) {
  rays.forEach(({ opacity, rotate }, index) => {
    const layer = layers[index]
    if (layer) {
      layer.style.opacity = opacity.toFixed(3)
      layer.style.transform = `rotate(${rotate.toFixed(3)}deg)`
    }
  })
}

// Uma volta do brilho do botão "Agendar Consulta" a cada 3 s (o laço conta em segundos),
// como nos outros botões (Button.css, --shiny-duration).
const SHINE_TURN_SECONDS = 3

function clearRays(layers) {
  for (const layer of layers) {
    layer.style.removeProperty('opacity')
    layer.style.removeProperty('transform')
  }
}

/** Chama `callback` depois de `delay` ms, com o navegador ocioso. Devolve a função que cancela. */
function afterIdle(callback, delay) {
  let idleId = null
  const timerId = setTimeout(() => {
    if (typeof requestIdleCallback === 'function') {
      idleId = requestIdleCallback(callback, { timeout: 1000 })
    } else {
      callback()
    }
  }, delay)

  return () => {
    clearTimeout(timerId)
    if (idleId !== null) {
      cancelIdleCallback(idleId)
    }
  }
}

/**
 * Figura do hero e o movimento do hero inteiro. Um só laço, a 30 quadros por segundo,
 * balança os raios do fundo (`raysRef`, o invólucro das camadas; ver heroRays.js),
 * desenha a figura animada, com a luz sobre ela no ritmo dos raios, e gira o brilho do
 * botão (`shineRef`, pela variável `--shine-turn`; ver Hero.css).
 *
 * A <img> fica sempre: é a semântica, o LCP e o plano B. O canvas entra por cima,
 * invisível até o primeiro quadro, e anima a mesma imagem. O WebGL só é preparado
 * depois da abertura do hero, com a página ociosa. Se qualquer etapa falhar, só a
 * <img> continua, e os raios seguem balançando. Com movimento reduzido, nada se move.
 * O laço para com a figura fora da tela e com a aba oculta.
 *
 * Com "economia de dados" a figura não é animada (canAnimateFigure). Passada a abertura, se
 * o ritmo real cair abaixo de ~18 quadros por segundo (createFrameHealth), a figura animada
 * vira a imagem parada; se ainda assim não der, os raios também param.
 */
export function HeroFigure({ raysRef, shineRef }) {
  const wrapperRef = useRef(null)
  const imageRef = useRef(null)
  const canvasRef = useRef(null)
  const reducedMotion = usePrefersReducedMotion()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (reducedMotion) {
      return undefined
    }

    const wrapper = wrapperRef.current
    const image = imageRef.current
    const canvas = canvasRef.current
    const layers = raysRef?.current ? [...raysRef.current.children] : []
    const shine = shineRef?.current ?? null
    let figure = null
    let figureStart = null
    let shown = false
    let cancelled = false
    let degraded = false
    let looping = false
    const health = createFrameHealth()
    const mountedAt = performance.now()
    let inView = true
    let tabVisible = document.visibilityState !== 'hidden'
    let resizeObserver = null
    let intersectionObserver = null

    const loop = createFrameLoop({
      onFrame(time) {
        const rays = raysAt(time)
        applyRays(layers, rays)
        shine?.style.setProperty('--shine-turn', `${((time / SHINE_TURN_SECONDS) % 1).toFixed(4)}turn`)

        // Durante a abertura (e com a figura ainda entrando) o ritmo não conta.
        const now = performance.now()
        if (now - mountedAt >= HEALTH_GRACE_MS && !health.record(now)) {
          // O aparelho não dá conta: primeiro sai a figura animada; depois, os raios.
          health.reset()
          if (figure) {
            dropFigure()
          } else {
            degraded = true
            looping = false
            loop.stop()
          }
          return
        }

        if (!figure) {
          return
        }

        // A figura conta o tempo desde que entrou: o movimento dela parte do zero.
        figureStart ??= time
        try {
          figure.render(time - figureStart, lightLevelFromOpacities(rays.map((ray) => ray.opacity)))
        } catch {
          // Falha de GL no meio do caminho: volta para a <img>, e os raios continuam.
          dropFigure()
          return
        }

        if (!shown) {
          shown = true
          setReady(true)
        }
      },
    })

    function sync() {
      if (inView && tabVisible && !degraded) {
        // Retomar não conta como lentidão: o intervalo da pausa fica fora da vigia.
        if (!looping) {
          health.reset()
        }
        looping = true
        loop.start()
      } else {
        looping = false
        loop.stop()
      }
    }

    // Falhou: mantém só a <img>. Os raios continuam.
    function dropFigure() {
      // Depois da limpeza do efeito, outra montagem (StrictMode) pode já ter o estado dela.
      if (cancelled) {
        return
      }

      figure?.destroy()
      figure = null
      setReady(false)
    }

    function handleVisibility() {
      tabVisible = document.visibilityState !== 'hidden'
      sync()
    }

    async function setupFigure() {
      if (!isWebGLAvailable() || !canAnimateFigure()) {
        return
      }

      const [mask] = await Promise.all([loadMask(), image.decode()])
      if (cancelled) {
        return
      }

      const created = await createHeroMotion({ canvas, image, mask, onFailure: dropFigure })
      if (cancelled) {
        created.destroy()
        return
      }

      figure = created
      resizeObserver = new ResizeObserver(() => figure?.resize())
      resizeObserver.observe(wrapper)
    }

    if (typeof IntersectionObserver === 'function') {
      intersectionObserver = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting
        sync()
      })
      intersectionObserver.observe(wrapper)
    }

    document.addEventListener('visibilitychange', handleVisibility)
    sync()
    const cancelSetup = afterIdle(() => setupFigure().catch(dropFigure), FIGURE_START_DELAY_MS)

    return () => {
      cancelled = true
      cancelSetup()
      resizeObserver?.disconnect()
      intersectionObserver?.disconnect()
      document.removeEventListener('visibilitychange', handleVisibility)
      loop.stop()
      figure?.destroy()
      clearRays(layers)
      shine?.style.removeProperty('--shine-turn')
      setReady(false)
    }
  }, [reducedMotion, raysRef, shineRef])

  return (
    <div className="hero__figure" ref={wrapperRef}>
      <img
        ref={imageRef}
        className="hero__image"
        src={figure1456}
        srcSet={`${figure910} 910w, ${figure1456} 1456w`}
        sizes="(min-width: 64rem) 82rem, min(142vw, 43rem)"
        width="1456"
        height="1024"
        decoding="async"
        fetchPriority="high"
        alt="Figura feminina dourada, de cabelo longo e liso, sorrindo de perfil sob feixes de luz"
      />
      <canvas
        ref={canvasRef}
        className={ready ? 'hero__canvas hero__canvas--ready' : 'hero__canvas'}
        aria-hidden="true"
      />
    </div>
  )
}
