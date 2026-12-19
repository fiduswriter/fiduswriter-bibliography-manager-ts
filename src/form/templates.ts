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
    `<div class="bib-categories">
        <div id="categories-field"></div>
        <div class="bib-add-category">
            <div class="fw-floating-field bib-new-category-field">
                <label>${gettext("Categories")}</label>
                <input type="text" id="new-category" placeholder="${gettext("Add category")}">
            </div>
            <button type="button" class="fw-button fw-light fw-small" id="add-category-btn">
                ${gettext("Add")}
            </button>
        </div>
    </div>`

export const bibDialog = ({
    bib_type,
    bibTypes
}: {
    bib_type: string | false
    bibTypes: typeof BibTypes
}): string => {
    const typeTitles = getAllTypeTitles()
    // Design 5 (boards 22/25/26): the Categories tab is always shown so
    // that new users can create categories from the form.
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
        },
        {
            id: "categories-tab",
            title: gettext("Categories"),
            template: categoriesTemplate
        }
    ]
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
                <input type="text" id="entry-key" class="fw-button fw-light" value="" list="entry-key-suggestions" placeholder="${gettext("Citation key")}" />
                <datalist id="entry-key-suggestions"></datalist>
                <div id="entry-key-warning" class="entry-key-warning"></div>
            </div>
        </div>
        ${dialogTabs.render()}`
}
