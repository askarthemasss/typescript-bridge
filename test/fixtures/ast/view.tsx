/**
 * A component.
 * @param props - The props with {@link Props} and {@linkcode Props.title}.
 * @returns The element.
 * @deprecated Use something else.
 */
export const View = (props: Props) => (
  <>
    <section id="main" {...props} data-x={1}>
      {props.title}
      <img src='a.png' />
      text &amp; more
    </section>
    <ns:tag />
  </>
)
/** @internal */
type Props = { title: string }
@decorate
class Decorated {
  @decorate() method() {}
}
declare function decorate(...args: unknown[]): any
