import { Accordion, Accordions } from 'fumadocs-ui/components/accordion'
import { ImageZoom } from 'fumadocs-ui/components/image-zoom'
import { Step, Steps } from 'fumadocs-ui/components/steps'
import defaultComponents from 'fumadocs-ui/mdx'
import type { MDXComponents } from 'mdx/types'
import Image from 'next/image'
import { Children, cloneElement, type ComponentProps, isValidElement, type ReactElement, type ReactNode } from 'react'

const REPO = 'https://github.com/Blockchain-Oracle/kakite/blob/main/'

/** Press it to see it large. */
const Photo = ({ className, ...props }: { src: string; alt: string; width: number; height: number; className?: string }) => (
  <div className={className}>
    <ImageZoom {...props} />
  </div>
)

type PictureProps = { src: string; alt: string; width: number; height: number; children?: string; kind?: 'phone' | 'card'; /** The height of the same screen's card, 1,248 wide, for a narrow column. Its file ends in "-card". */ card?: number }
/** A photo of the real product. */
const Picture = ({ children, kind, card, ...photo }: PictureProps) => (
  <figure className="docs-picture not-prose" data-kind={kind}>
    <Photo {...photo} {...(card && { className: 'if-wide' })} />
    {card && <Photo {...photo} src={photo.src.replace('.webp', '-card.webp')} width={1248} height={card} className="if-narrow" />}
    {children && <figcaption>{children}</figcaption>}
  </figure>
)

type DrawingProps = { name: string; alt: string; wide: [number, number]; tall: [number, number] }
/** A drawing of how it works, laid out once for a laptop and once for a phone. Its source is in .github/diagrams. */
const Drawing = ({ name, alt, wide, tall }: DrawingProps) => (
  <figure className="docs-picture not-prose" data-kind="drawing">
    <Photo src={`/docs/${name}-wide.webp`} alt={alt} width={wide[0]} height={wide[1]} className="if-wide" />
    <Photo src={`/docs/${name}-tall.webp`} alt={alt} width={tall[0]} height={tall[1]} className="if-narrow" />
  </figure>
)

type Part = ReactElement<{ children?: ReactNode }>
const partsOf = (whole?: ReactNode) => Children.toArray(whole).filter((part): part is Part => isValidElement(part))
const textOf = (part?: ReactNode): string => (typeof part === 'string' ? part : Children.toArray(isValidElement<{ children?: ReactNode }>(part) ? part.props.children : part).map((inside) => (typeof inside === 'string' ? inside : textOf(inside))).join(''))
const PlainTable = defaultComponents.table

/** Four columns or more don't fit a phone. There each cell stands on a line of its own, with the name of its column. */
function Table({ children, ...props }: ComponentProps<'table'>) {
  const [head, body] = partsOf(children)
  const names = partsOf(partsOf(head?.props.children)[0]?.props.children).map((name) => textOf(name))
  if (!body || names.length < 4) return <PlainTable {...props}>{children}</PlainTable>
  const rows = partsOf(body.props.children).map((row) =>
    cloneElement(row, {}, partsOf(row.props.children).map((cell, i) => cloneElement(cell as ReactElement<{ 'data-label'?: string }>, { 'data-label': names[i] }))),
  )
  return <PlainTable {...props}>{head}{cloneElement(body, {}, rows)}</PlainTable>
}

/** One of the things it does, with a photo of it. */
const Job = ({ title, href, photo, alt, height, children }: { title: string; href: string; photo: string; alt: string; height: number; children: string }) => (
  <a href={href} className="docs-job" data-card>
    <Image src={photo} alt={alt} width={1248} height={height} />
    <strong>{title}</strong>
    <span>{children}</span>
  </a>
)
const Jobs = ({ children }: { children: ReactNode }) => <div className="docs-jobs not-prose">{children}</div>

/** Where in the code it happens. */
const Code = ({ at, children }: { at: string; children?: string }) => (
  <a href={`${REPO}${at}`} target="_blank" rel="noreferrer">
    <code>{children ?? at.split('/').at(-1)}</code>
  </a>
)

export const parts: MDXComponents = { ...defaultComponents, table: Table, Accordion, Accordions, Step, Steps, Picture, Drawing, Job, Jobs, Code }
