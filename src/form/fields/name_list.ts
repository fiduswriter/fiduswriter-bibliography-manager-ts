import {NameFieldForm} from "./name.js"
import {ItemListGroup} from "./item_list.js"
import type {NameDictObject} from "../../types/biblio.js"

export class NameListForm {
    dom: HTMLElement
    itemGroup: ItemListGroup<NameDictObject, NameFieldForm>

    constructor(dom: HTMLElement, initialValue: NameDictObject[] = []) {
        this.dom = dom
        this.itemGroup = new ItemListGroup<NameDictObject, NameFieldForm>({
            dom,
            initialValues: initialValue,
            emptyValue: () => ({}) as NameDictObject,
            itemClass: "name-field",
            createController: (mountEl, value) => {
                const fieldHandler = new NameFieldForm(mountEl, value)
                fieldHandler.init()
                return fieldHandler
            }
        })
    }

    init(): void {
        // Items are rendered by the ItemListGroup constructor.
    }

    get value(): NameDictObject[] | false {
        const formValue = this.itemGroup.values
        if (formValue.length === 0) {
            return false
        }
        return formValue
    }

    check(): boolean {
        return this.itemGroup.check()
    }

    destroy(): void {
        this.itemGroup.destroy()
    }
}
