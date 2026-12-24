const holder = {}
Object.defineProperty(holder, 'fixed', { value: 1 })
Object.defineProperty(holder, 'locked', { value: 1, writable: false })
Object.defineProperty(holder, 'open', { value: 1, writable: true })
Object.defineProperty(holder, 'getter', { get: () => 1 })
Object.defineProperty(holder, 'both', { get: () => 1, set: (value) => void value })
class Documented {
  constructor() {
    /** @readonly */
    this.tagged = 1
    this.untagged = 1
  }
}
holder.fixed
holder.locked
holder.open
holder.getter
holder.both
new Documented().tagged
new Documented().untagged
