import {escapeText, gettext, initFloatingLabels} from "fwtoolkit"

export interface ListItemController<V> {
    readonly value: V | false
    check(): boolean
    destroy?(): void
}

interface ListEntry<C> {
    root: HTMLElement
    controller: C
    abort: AbortController
}

export interface ItemListGroupOptions<V, C extends ListItemController<V>> {
    dom: HTMLElement
    initialValues?: V[]
    emptyValue: () => V
    itemClass: string
    createController: (mountEl: HTMLElement, initialValue: V) => C
}

/**
 * List of sub-form items (authors, key-list values, ...) rendered as stacked
 * item blocks with a green `+` add control below each item's fields and a `-`
 * remove control next to it when there is more than one item (Design 5).
 *
 * Existing items are never re-created when adding or removing a sibling, so
 * focus and ProseMirror state in other items are preserved.
 */
export class ItemListGroup<
    V,
    C extends ListItemController<V>
> {
    dom: HTMLElement
    options: ItemListGroupOptions<V, C>
    private listEl: HTMLElement
    private entries: ListEntry<C>[] = []

    constructor(options: ItemListGroupOptions<V, C>) {
        this.options = options
        this.dom = options.dom
        this.dom.innerHTML = `<div class="bib-item-list"></div>`
        this.listEl = this.dom.querySelector(".bib-item-list") as HTMLElement

        const initial = options.initialValues?.length
            ? options.initialValues
            : [options.emptyValue()]
        initial.forEach(value => this.insertEntry(value, null, false))
        this.updateRemoveVisibility()
        initFloatingLabels(this.listEl)
    }

    get controllers(): C[] {
        return this.entries.map(entry => entry.controller)
    }

    get values(): V[] {
        const out: V[] = []
        this.entries.forEach(entry => {
            const value = entry.controller.value
            if (value !== false) {
                out.push(value)
            }
        })
        return out
    }

    check(): boolean {
        return this.entries.every(entry => entry.controller.check())
    }

    destroy(): void {
        this.entries.forEach(entry => {
            entry.abort.abort()
            entry.controller.destroy?.()
        })
        this.entries = []
        this.dom.innerHTML = ""
    }

    private insertEntry(
        value: V,
        afterRoot: HTMLElement | null,
        focusNew: boolean
    ): void {
        const root = document.createElement("div")
        root.className = "bib-item"

        const body = document.createElement("div")
        body.className = "bib-item-body"
        const mount = document.createElement("div")
        mount.className = this.options.itemClass
        body.appendChild(mount)
        root.appendChild(body)

        const actions = document.createElement("div")
        actions.className = "bib-item-actions"
        actions.innerHTML = `<button type="button" class="bib-item-add" aria-label="${escapeText(
            gettext("Add")
        )}" title="${escapeText(
            gettext("Add")
        )}"><i class="fa-solid fa-circle-plus" aria-hidden="true"></i></button><button type="button" class="bib-item-remove" aria-label="${escapeText(
            gettext("Remove")
        )}" title="${escapeText(
            gettext("Remove")
        )}"><i class="fa-solid fa-circle-minus" aria-hidden="true"></i></button>`
        root.appendChild(actions)

        if (afterRoot) {
            afterRoot.insertAdjacentElement("afterend", root)
        } else {
            this.listEl.appendChild(root)
        }

        const controller = this.options.createController(mount, value)
        const abort = new AbortController()
        const indexOfEntry = (): number =>
            this.entries.findIndex(entry => entry.root === root)

        actions.querySelector(".bib-item-add")?.addEventListener(
            "click",
            event => {
                event.preventDefault()
                this.insertEntry(
                    this.options.emptyValue(),
                    root,
                    true
                )
            },
            {signal: abort.signal}
        )
        actions.querySelector(".bib-item-remove")?.addEventListener(
            "click",
            event => {
                event.preventDefault()
                const index = indexOfEntry()
                if (index !== -1) {
                    this.removeEntry(index)
                }
            },
            {signal: abort.signal}
        )

        this.entries.push({
            root,
            controller,
            abort
        })
        // Keep entries array in DOM order when inserting in the middle.
        if (afterRoot) {
            const domRoots = Array.from(this.listEl.children)
            this.entries.sort(
                (a, b) =>
                    domRoots.indexOf(a.root) - domRoots.indexOf(b.root)
            )
        }

        this.updateRemoveVisibility()
        initFloatingLabels(root)

        if (focusNew) {
            this.focusFirstControl(body)
        }
    }

    private removeEntry(index: number): void {
        if (this.entries.length <= 1) {
            return
        }
        const entry = this.entries[index]
        const nextFocusBody =
            this.entries[Math.max(0, index - 1)]?.root.querySelector(
                ".bib-item-body"
            )

        entry.abort.abort()
        entry.controller.destroy?.()
        entry.root.remove()
        this.entries.splice(index, 1)

        this.updateRemoveVisibility()
        if (nextFocusBody instanceof HTMLElement) {
            this.focusFirstControl(nextFocusBody)
        }
    }

    private updateRemoveVisibility(): void {
        const showRemove = this.entries.length > 1
        this.entries.forEach(entry => {
            const removeBtn = entry.root.querySelector(
                ".bib-item-remove"
            ) as HTMLButtonElement | null
            if (removeBtn) {
                removeBtn.hidden = !showRemove
            }
        })
    }

    private focusFirstControl(container: HTMLElement): void {
        const control = container.querySelector<HTMLElement>(
            "[contenteditable='true'], select, input:not([type='checkbox'])"
        )
        control?.focus()
    }
}
