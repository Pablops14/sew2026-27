<?php
//Declarar el uso estricto de tipos
declare(strict_types=1);
//Cargar controladorClasificaciones.php
require_once "php/controladorClasificaciones.php";
//Crear instancia de la clase ControladorClasificaciones
$controlador = new ControladorClasificaciones();
//Invocar al metodo para obtener el contenido completo que se incorpora a <main> de Clasificaciones
$contenidoMain = $controlador->obtenerContenidoMain();
?>
<!DOCTYPE HTML>

<html lang="es">
<head>
    <!-- Datos que describen el documento -->
    <meta charset="UTF-8" />
    <title>LaVuelta2026: Clasificaciones</title>

    <meta name="author" content="Pablo Perez Saavedra" />
    <meta name="description" content="Documento clasificaciones del proyecto LaVuelta2026" />

    <meta name="viewport" content="width=device-width, initial-scale=1.0" />

    <!--Enlace a las hojas de estilo-->
    <link rel="stylesheet" type="text/css" href="estilo/estilo.css" />
    <link rel="stylesheet" type="text/css" href="estilo/layout.css" />
    <link rel="icon" type="image/x-icon" sizes="32x32" href="multimedia/favicon.ico" />
    <script src="js/menu.js" defer></script>
    <script src="js/buscador.js" defer></script>
</head>

<body>
   <!-- contenido de clasificaciones.php  -->
    <header>
        <h1><a href="index.html">LaVuelta2026</a></h1>
        <button type="button" aria-label="Abrir menú de navegación" aria-expanded="false">☰</button>
        <nav>
            <a href="index.html" title="Página de inicio de LaVuelta2026">Inicio</a>
            <a href="ciclista.html" title="Información sobre los ciclistas de la carrera">Ciclista</a>
            <a href="equipo.html" title="Información sobre los equipos participantes">Equipo</a>
            <a href="etapa.html" title="Información sobre la etapa Andorra la Vella - Andorra la Vella">Etapa</a>
            <a href="meteorologia.html" title="Información meteorológica de la etapa">Meteorología</a>
            <a href="clasificaciones.php" aria-current="page" title="Clasificaciones de la carrera">Clasificaciones</a>
            <a href="juegos.html" title="Juegos relacionados con la carrera">Juegos</a>
            <a href="ayuda.html" title="Ayuda para usar el sitio web">Ayuda</a>
        </nav>
    </header>
    <!-- Herramientas -->
    <div>
        <search aria-label="Buscador">
            <label for="busqueda"><img src="multimedia/buscador.png" alt="icono lupa" width="16" height="16" /></label>
            <input type="search" id="busqueda" aria-label="Buscar" placeholder="Buscar…" />
        </search>
        <a href="php/admin.php" title="Acceso a la zona de administración"><img src="multimedia/admin.png" alt="icono admin" width="16" height="16" /> Admin</a>
    </div>
    <nav aria-label="migas">
        <ol>
            <li><a href="index.html">Inicio</a></li>
            <li>&gt;&gt;</li>
            <li>Clasificaciones</li>
        </ol>
    </nav>
    <main>
        <?= $contenidoMain ?>
    </main>
    <footer>
        <p>Pablo Pérez Saavedra</p>
        <address>
            <a href="mailto:uo288816@uniovi.es">uo288816@uniovi.es</a>
        </address>
    </footer>
</body>
</html>