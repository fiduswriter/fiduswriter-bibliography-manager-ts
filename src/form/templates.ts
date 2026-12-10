/** A template for the bibliography item edit dialog. */
import {DialogTabs} from "fwtoolkit"
import {BibTypes} from "bibliojson"
import {getAllTypeTitles} from "./strings.js"

/* Design 5 (screen 22): a single column of floating-label fields — the
   label sits inside the field as a placeholder and floats to the top once
   the field is filled or focused. */
const requiredFieldsTemplate = (): string =>
    `<div class="bib-fields" id="eo-fields"></div>
    <div class="bib-fields" id="req-fields"></div>`

const optionalFieldsTemplate = (): string =>
    `<div class="bib-fields" id="opt-fields"></div>`

const categoriesTemplate = (): string =>
    `<div class="fw-floating-field bib-categories">
        <label>${gettext("Categories")}</label>
        <div id="categories-field"></div>
    </div>`

export const bibDialog = ({
    bib_type,
    bibTypes,
    hasCats
}: {
    bib_type: string | false
    bibTypes: typeof BibTypes
    hasCats: boolean
}): string => {
    const typeTitles = getAllTypeTitles()
    const tabs = [
        {
            id: "req-fields-tab",
            title: gettext("Required Fields"),
            template: requiredFieldsTemplate
        },
        {
            id: "opt-fields-tab",
            title: gettext("Optional Fields"),
            template: optionalFieldsTemplate
        }
    ]
    if (hasCats) {
        tabs.push({
            id: "categories-tab",
            title: gettext("Categories"),
            template: categoriesTemplate
        })
    }
    const dialogTabs = new DialogTabs(tabs, {containerId: "bib-dialog-tabs"})
    return `<div class="bib-dialog-header">
            <div class="fw-select-container">
                <select id="select-bibtype" class="fw-button fw-light fw-large" required>
                    ${
                        bib_type === false
                            ? `<option class="fw-placeholder" selected disabled value="">${gettext("Select source type")}</option>`
                            : ""
                    }
                    ${Object.keys(bibTypes)
                        .map(
                            key =>
                                `<option value="${key}"
                                    ${key === bib_type ? "selected" : ""}>
                                ${typeTitles[key]}
                            </option>`
                        )
                        .join("")}
                </select>
                <div class="fw-select-arrow fa fa-caret-down"></div>
            </div>
            <div class="entry-key-input-container">
                <input type="text" id="entry-key" class="fw-button fw-light" value="" placeholder="${gettext("Citation key")}" />
                <div id="entry-key-warning" class="entry-key-warning"></div>
            </div>
        </div>
        ${dialogTabs.render()}`
}
