"use strict";

class Buscador {

    constructor() {
        const lupa = document.querySelector("search label img");
        const entrada = document.querySelector("search input");
        //bind() permite que this dentro de buscar sea el objeto Buscador
        //Si no se usase bind() this sería la imagen pulsada
        lupa.addEventListener("click", this.buscar.bind(this));
        entrada.addEventListener("keypress", (event) => {
            if (event.key === "Enter") this.buscar();
        });
    }

    buscar() {
        this.limpiar_busqueda();

        const resultados = [];
        const texto = document.querySelector("search input").value.trim();

        if (texto !== "") {
            //Se escapan los caracteres especiales para buscar el texto literal
            const texto_buscar = texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regexp = new RegExp(texto_buscar, "gi");
            const recorrido = document.createTreeWalker(document.querySelector("body"), NodeFilter.SHOW_TEXT);
            let nodo = recorrido.nextNode();

            while (nodo) {
                //Con el flag "g" test() guarda lastIndex entre llamadas: se reinicia en cada nodo
                regexp.lastIndex = 0;
                if (regexp.test(nodo.textContent)) resultados.push(nodo);
                nodo = recorrido.nextNode();
            }

            resultados.forEach(node => {
                const partes = node.textContent.split(new RegExp(`(${texto_buscar})`, 'gi'));
                node.replaceWith(...partes.map((parte, indice) => {
                    if (indice % 2 === 0) return document.createTextNode(parte);
                    const marca = document.createElement('mark');
                    marca.textContent = parte;
                    return marca;
                }));
            });
        }
    }

    limpiar_busqueda() {
        const marcas = document.querySelectorAll("mark");
        marcas.forEach(marca => {
            marca.replaceWith(document.createTextNode(marca.textContent));
        });
        document.querySelector("body").normalize();
    }
}

const buscador = new Buscador();
