// Atalhos de DOM tipados. Os campos dos menus são <input>/<select>; ambos têm value, checked e disabled acessíveis por aqui.
export type Field = HTMLInputElement;
/** Elemento da página pelo id. */
export const $ = (id: string) => document.getElementById(id) as Field;
/** Campo que disparou o evento. */
export const field = (e: Event) => e.target as Field;
