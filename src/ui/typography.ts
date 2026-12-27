// Typographie française : espace fine insécable avant € % ! ? : ; » et après «, dans tous les textes affichés.
import { options, type VNode } from 'preact';

const fix = (text: string): string => text.replace(/ (?=[€%!?:;»›→])/g, '\u202f').replace(/« /g, '«\u202f');
const walk = (child: unknown): unknown => (typeof child === 'string' ? fix(child) : Array.isArray(child) ? child.map(walk) : child);

const before = options.vnode;
options.vnode = (vnode: VNode) => {
  const props = vnode.props as { children?: unknown } | null;
  if (props && props.children !== undefined && typeof vnode.type === 'string') props.children = walk(props.children);
  before?.(vnode);
};
