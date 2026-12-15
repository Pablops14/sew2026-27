<?php
/*
 * Clase GestorBaseDatos - Capa de Modelo y Persistencia (LaVuelta2026)
 * 
 * Gestiona la conexión con el servidor MySQL, la creación y mantenimiento de la
 * base de datos en Tercera Forma Normal (3FN), la importación de datos desde
 * ficheros heterogéneos (SQL, CSV, JSON y XML), la extracción web mediante scraping
 * y las consultas SQL necesarias para generar las clasificaciones oficiales de LaVuelta 2026.
 *
 * v1 - Jaime Solís Martínez 
 * v2 - B. Cristina Pelayo García-Bustelo
 */

declare(strict_types=1);
require_once 'scraper.php';

class GestorBaseDatos
{
    /* URL base que contiene las clasificaciones para usar en el scraper */
    private string $urlBaseEtapa = "https://www.lavuelta.es/es/clasificaciones/etapa-";

    /* Datos de conexión con el servidor MySQL y nombre de la base de datos */
    private string $server;
    private string $username;
    private string $password;
    private string $database;

    public function __construct()
    {
        $this->server = "localhost";
        $this->username = "DBUSERSEW";
        $this->password = "DBPSWDSEW";
        $this->database = "lavuelta2026";
    }
    
    /* Establece una conexión con el servidor de bases de datos MySQL */
    private function conectarServidor(): mysqli
    {
        try {
            return new mysqli($this->server, $this->username, $this->password);
        } catch (mysqli_sql_exception $e) {
            throw new Exception("No se pudo conectar con el servidor de base de datos: " . $e->getMessage());
        }
    }   

    /* Establece una conexión con la base de datos */
    private function conectarBaseDatos(): mysqli
    {
        try {
            $conexion = new mysqli($this->server, $this->username, $this->password, $this->database);
            $conexion->set_charset("utf8mb4"); /* Codificación de caracteres para nombres con tildes */
            return $conexion;
        } catch (mysqli_sql_exception $e) {
            throw new Exception("No se pudo conectar con la base de datos '{$this->database}': " . $e->getMessage());
        }
    }

    /* Lee y valida el contenido de un archivo .sql ubicado en la carpeta scripts-SQL */
    private function leerScriptSQL(string $nombreScript): string
    {
        $ruta = __DIR__ . "/scripts-SQL/" . $nombreScript;

        if (!file_exists($ruta)) {
            throw new Exception("No se encuentra el archivo '$ruta'.");
        }

        $contenido = file_get_contents($ruta);
        if ($contenido === false) {
            throw new Exception("No se pudo leer el contenido de '$ruta'.");
        }

        return $contenido;
    }

    /* Ejecuta un script con varias sentencias SQL y recorre todos sus resultados */
    /* Si alguna sentencia falla, mysqli lanza mysqli_sql_exception al avanzar con next_result */
    private function ejecutarScriptMultiple(mysqli $conexion, string $sql): void
    {
        $conexion->multi_query($sql);
        do {
            $resultado = $conexion->store_result();
            if ($resultado instanceof mysqli_result) {
                $resultado->free();
            }
        } while ($conexion->more_results() && $conexion->next_result());
    }

    /* Crea la base de datos y todas sus tablas ejecutando el script SQL inicial */
    /* Requiere control de excepciones y finally */
    public function crearBaseDatos(): string
    {
        $conexion = null;
        try {
            $sql = $this->leerScriptSQL("crearBD-Lavuelta2026.sql");
            $conexion = $this->conectarServidor();
            $this->ejecutarScriptMultiple($conexion, $sql);
            return "Base de datos '{$this->database}' y sus tablas creadas correctamente.";
        } catch (Exception $e) {
            return "Error al crear la base de datos: " . $e->getMessage();
        } finally {
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Elimina por completo la base de datos (estructura y datos) ejecutando el script SQL de borrado */
    /* Requiere control de excepciones y finally */
    public function borrarBaseDatos(): string
    {
        $conexion = null;
        try {
            $sql = $this->leerScriptSQL("borrarBD-Lavuelta2026.sql");
            $conexion = $this->conectarServidor();
            $this->ejecutarScriptMultiple($conexion, $sql);
            return "Base de datos '{$this->database}' borrada correctamente.";
        } catch (Exception $e) {
            return "Error al borrar la base de datos: " . $e->getMessage();
        } finally {
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Vacía el contenido de todas las tablas ejecutando el script SQL de reinicialización */
    /* Es necesario rereactivar las claves foráneas antes de finalizar el método */
    /* Requiere control de excepciones y finally */
    public function inicializarBaseDatos(): string
    {
        $conexion = null;
        try {
            $sql = $this->leerScriptSQL("reinicializarBD-Lavuelta2026.sql");
            $conexion = $this->conectarBaseDatos();
            $this->ejecutarScriptMultiple($conexion, $sql);
            return "Base de datos '{$this->database}' reinicializada correctamente (tablas vacías).";
        } catch (Exception $e) {
            return "Error al reinicializar la base de datos: " . $e->getMessage();
        } finally {
            /* Las claves foráneas se reactivan en la última línea del script (SET FOREIGN_KEY_CHECKS = 1) */
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Carga la información de las 21 etapas de la carrera desde el archivo en formato CSV (etapas.csv) */
    /* Requiere control de excepciones y finally */
    public function cargarCSV(): string
    {
        $archivo = null;
        $conexion = null;
        $sentencia = null;
        try {
            $ruta = __DIR__ . "/etapas.csv";
            $archivo = fopen($ruta, "r");
            if ($archivo === false) {
                $archivo = null;
                throw new Exception("No se pudo abrir el archivo '$ruta'.");
            }

            $conexion = $this->conectarBaseDatos();
            $sentencia = $conexion->prepare($this->leerScriptSQL("insertarEtapa.sql"));

            /* Primera línea: cabecera (num;fecha;salida;llegada;distancia;tipo) */
            fgetcsv($archivo, 0, ";");

            $insertadas = 0;
            while (($fila = fgetcsv($archivo, 0, ";")) !== false) {
                if (count($fila) < 5) {
                    continue; /* Línea vacía */
                }
                $etapa = (int) $fila[0];
                $fecha = trim($fila[1]);
                $salida = trim($fila[2]);
                $llegada = trim($fila[3]);
                $kilometros = (float) trim(str_replace("km", "", $fila[4])); /* "104.8 km" -> 104.8 */

                $sentencia->bind_param("isssd", $etapa, $fecha, $salida, $llegada, $kilometros);
                $sentencia->execute();
                $insertadas++;
            }

            return "Etapas cargadas correctamente desde etapas.csv: $insertadas etapas.";
        } catch (Exception $e) {
            return "Error al cargar las etapas (CSV): " . $e->getMessage();
        } finally {
            if ($sentencia !== null) {
                $sentencia->close();
            }
            if ($conexion !== null) {
                $conexion->close();
            }
            if ($archivo !== null) {
                fclose($archivo);
            }
        }
    }

    /* Carga los equipos y sus corredores desde el archivo en formato JSON (lavuelta.json) */
    /* Requiere control de excepciones y finally */
    public function cargarJSON(): string
    {
        $conexion = null;
        $sentenciaEquipo = null;
        $sentenciaCorredor = null;
        try {
            $ruta = __DIR__ . "/../js/recursos/lavuelta.json";
            $datos = file_get_contents($ruta);
            if ($datos === false) {
                throw new Exception("No se pudo leer el archivo '$ruta'.");
            }

            $json = json_decode($datos);
            if ($json === null || !isset($json->equipos)) {
                throw new Exception("El archivo lavuelta.json no tiene un formato JSON válido.");
            }

            $conexion = $this->conectarBaseDatos();
            $sentenciaEquipo = $conexion->prepare($this->leerScriptSQL("insertarEquipo.sql"));
            $sentenciaCorredor = $conexion->prepare($this->leerScriptSQL("insertarCorredor.sql"));

            $numEquipos = 0;
            $numCorredores = 0;
            foreach ($json->equipos as $indice => $equipo) {
                /* id_equipo no es AUTO_INCREMENT (insert_id sería 0) y el JSON no trae identificador:
                   se genera aquí y se reutiliza para los corredores anidados dentro de este mismo equipo */
                $idEquipo = $indice + 1;
                $codigoUci = $equipo->codigo_uci;
                $nombreEquipo = $equipo->nombre;

                $sentenciaEquipo->bind_param("iss", $idEquipo, $codigoUci, $nombreEquipo);
                $sentenciaEquipo->execute();
                $numEquipos++;

                foreach ($equipo->corredores as $corredor) {
                    $dorsal = (int) $corredor->dorsal;
                    $nombre = $corredor->nombre . " " . $corredor->apellidos;
                    $nacionalidad = $corredor->nacionalidad_codigo;

                    $sentenciaCorredor->bind_param("issi", $dorsal, $nombre, $nacionalidad, $idEquipo);
                    $sentenciaCorredor->execute();
                    $numCorredores++;
                }
            }

            return "Datos cargados correctamente desde lavuelta.json: $numEquipos equipos y $numCorredores corredores.";
        } catch (Exception $e) {
            return "Error al cargar los equipos y corredores (JSON): " . $e->getMessage();
        } finally {
            if ($sentenciaCorredor !== null) {
                $sentenciaCorredor->close();
            }
            if ($sentenciaEquipo !== null) {
                $sentenciaEquipo->close();
            }
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Carga los abandonos de la carrera desde el archivo en formato XML (abandonos.xml) */
    /* Requiere control de excepciones y finally */
    public function cargarXML(): string
    {
        $conexion = null;
        $sentencia = null;
        try {
            $ruta = __DIR__ . "/abandonos.xml";
            $datos = file_get_contents($ruta);
            if ($datos === false) {
                throw new Exception("No se pudo leer el archivo '$ruta'.");
            }

            $xml = new SimpleXMLElement($datos);

            $conexion = $this->conectarBaseDatos();
            $sentencia = $conexion->prepare($this->leerScriptSQL("insertarAbandono.sql"));

            $insertados = 0;
            foreach ($xml->etapa as $etapa) {
                $numEtapa = (int) $etapa['numero'];
                foreach ($etapa->abandono as $abandono) {
                    $dorsal = (int) $abandono['dorsal'];
                    $motivo = trim((string) $abandono);

                    $sentencia->bind_param("iis", $dorsal, $numEtapa, $motivo);
                    $sentencia->execute();
                    $insertados++;
                }
            }

            return "Abandonos cargados correctamente desde abandonos.xml: $insertados abandonos.";
        } catch (Exception $e) {
            return "Error al cargar los abandonos (XML): " . $e->getMessage();
        } finally {
            if ($sentencia !== null) {
                $sentencia->close();
            }
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Llama al scraper para obtener los corredores clasificados en una etapa concreta */
    /* Para la etapa 21 los datos se leen de etapa21.csv */
    /* Requiere control de excepciones y finally en la lectura del fichero csv */
    private function descargarDatosEtapa(int $numEtapa): array
    {
        if ($numEtapa === 21) {
            /* Lee la información de la etapa 21 desde el fichero etapa21.csv y la devuelve */
            $archivo = null;
            try {
                $ruta = __DIR__ . "/etapa21.csv";
                $archivo = fopen($ruta, "r");
                if ($archivo === false) {
                    $archivo = null;
                    throw new Exception("No se pudo abrir el archivo '$ruta'.");
                }

                /* Primera línea: cabecera (Puesto;Corredor;Dorsal;Equipo;Tiempo;Diferencia;Bonificacion;Penalizacion) */
                fgetcsv($archivo, 0, ";");

                $corredores = [];
                while (($fila = fgetcsv($archivo, 0, ";")) !== false) {
                    if (count($fila) < 8) {
                        continue; /* Línea vacía */
                    }
                    $fila = array_map(fn($campo) => trim((string) $campo), $fila);
                    $corredores[] = new Corredor($fila[0], $fila[1], $fila[2], $fila[3], $fila[4], $fila[5], $fila[6], $fila[7]);
                }
                return $corredores;
            } catch (Exception $e) {
                throw new Exception("Error al leer la etapa 21 desde etapa21.csv: " . $e->getMessage());
            } finally {
                if ($archivo !== null) {
                    fclose($archivo);
                }
            }
        }

        /* Procesa la información de la etapa desde ScraperVuelta y la devuelve */
        $scraper = new ScraperVuelta($this->urlBaseEtapa . $numEtapa);
        return $scraper->procesar();
    }

    /* Vacía las clasificaciones previas y carga desde la etapa 1 hasta la etapa indicada utilizando el método descargarDatosEtapa */
    /* Se debe configurar el tiempo limite con set_time_limit para evitar el limite de tiempo de PHP para operaciones largas */
    /* Requiere control de excepciones y finally */
    public function obtenerClasificacionEtapas(int $etapa): string
    {
        $conexion = null;
        $sentencia = null;
        try {
            set_time_limit(600); /* Hasta 21 descargas de lavuelta.es */

            $conexion = $this->conectarBaseDatos();

            /* Se vacían las clasificaciones previas para no duplicar registros */
            $conexion->query($this->leerScriptSQL("vaciarClasificacionEtapa.sql"));

            $sentencia = $conexion->prepare($this->leerScriptSQL("insertarClasificacionEtapa.sql"));

            $resumen = [];
            for ($numEtapa = 1; $numEtapa <= $etapa; $numEtapa++) {
                $insertados = 0;
                foreach ($this->descargarDatosEtapa($numEtapa) as $corredor) {
                    /* Se descartan las filas sin puesto o dorsal (p. ej. la fila 'Sin datos' de una etapa sin clasificación) */
                    if (!ctype_digit($corredor->puesto) || !ctype_digit($corredor->dorsal) || (int) $corredor->dorsal === 0) {
                        continue;
                    }
                    $dorsal = (int) $corredor->dorsal;
                    $posicion = (int) $corredor->puesto;
                    $tiempo = $this->tiempoEnSegundos($corredor->tiempo);
                    $bonificacion = $this->tiempoEnSegundos($corredor->bonificacion);
                    $penalizacion = $this->tiempoEnSegundos($corredor->penalizacion);

                    $sentencia->bind_param("iiiiii", $numEtapa, $dorsal, $posicion, $tiempo, $bonificacion, $penalizacion);
                    $sentencia->execute();
                    $insertados++;
                }
                $resumen[] = "etapa $numEtapa: $insertados";
            }

            return "Clasificaciones cargadas correctamente hasta la etapa $etapa (" . implode(", ", $resumen) . " corredores).";
        } catch (Exception $e) {
            return "Error al obtener las clasificaciones de las etapas: " . $e->getMessage();
        } finally {
            if ($sentencia !== null) {
                $sentencia->close();
            }
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Método que abre una única conexión, detecta cual es la última etapa y devuelve todos los datos de las clasificaciones */
    /* Requiere control de excepciones y finally */
    public function obtenerDatosClasificaciones(): array
    {
        $conexion = null;
        $sentencia = null;
        $resultado = null;
        try {
            $conexion = $this->conectarBaseDatos();

            /* Última etapa con clasificaciones cargadas (NULL si la tabla está vacía) */
            $sentencia = $conexion->prepare($this->leerScriptSQL("consultarUltimaEtapa.sql"));
            $sentencia->execute();
            $resultado = $sentencia->get_result();
            $fila = $resultado->fetch_assoc();
            $etapaActual = (int) ($fila['ultima'] ?? 0);

            if ($etapaActual === 0) {
                return [
                    'etapaActual' => 0,
                    'infoEtapa'   => '',
                    'etapa'       => [],
                    'general'     => [],
                    'equipos'     => []
                ];
            }

            return [
                'etapaActual' => $etapaActual,
                'infoEtapa'   => $this->obtenerInfoEtapa($conexion, $etapaActual),
                'etapa'       => $this->obtenerClasificacionEtapaIndividual($conexion, $etapaActual),
                'general'     => $this->obtenerClasificacionGeneral($conexion, $etapaActual),
                'equipos'     => $this->obtenerClasificacionEquipos($conexion, $etapaActual)
            ];
        } catch (Exception $e) {
            throw new Exception("Error al obtener los datos de las clasificaciones: " . $e->getMessage());
        } finally {
            if ($resultado instanceof mysqli_result) {
                $resultado->free();
            }
            if ($sentencia !== null) {
                $sentencia->close();
            }
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Devuelve el texto ("Salida > Llegada – dd/mm/aaaa") de una etapa concreta */
    /* Requiere control de excepciones y finally */
    private function obtenerInfoEtapa(mysqli $conexion, int $etapa): string
    {
        $sentencia = null;
        $resultado = null;
        try {
            $sentencia = $conexion->prepare($this->leerScriptSQL("consultarInfoEtapa.sql"));
            $sentencia->bind_param("i", $etapa);
            $sentencia->execute();
            $resultado = $sentencia->get_result();

            $fila = $resultado->fetch_assoc();
            if ($fila === null) {
                return "";
            }

            $fecha = DateTime::createFromFormat("Y-m-d", (string) $fila['fecha']);
            return $fila['salida'] . " > " . $fila['llegada'] . " – " . $fecha->format("d/m/Y");
        } catch (Exception $e) {
            throw new Exception("Error al consultar la información de la etapa $etapa: " . $e->getMessage());
        } finally {
            if ($resultado instanceof mysqli_result) {
                $resultado->free();
            }
            if ($sentencia !== null) {
                $sentencia->close();
            }
        }
    }

    /* Clasificación individual de una etapa concreta */
    /* Requiere control de excepciones y finally */
    private function obtenerClasificacionEtapaIndividual(mysqli $conexion, int $etapa): array
    {
        $sentencia = null;
        $resultado = null;
        try {
            $sentencia = $conexion->prepare($this->leerScriptSQL("consultarClasificacionEtapa.sql"));
            $sentencia->bind_param("i", $etapa);
            $sentencia->execute();
            $resultado = $sentencia->get_result();

            $clasificacion = [];
            while ($fila = $resultado->fetch_assoc()) {
                $clasificacion[] = [
                    'posicion'     => (int) $fila['posicion'],
                    'dorsal'       => (int) $fila['dorsal'],
                    'ciclista'     => (string) $fila['ciclista'],
                    'nacionalidad' => (string) $fila['nacionalidad'],
                    'equipo'       => (string) $fila['equipo'],
                    'tiempo'       => (string) $fila['tiempo']
                ];
            }
            return $clasificacion;
        } catch (Exception $e) {
            throw new Exception("Error al consultar la clasificación de la etapa $etapa: " . $e->getMessage());
        } finally {
            if ($resultado instanceof mysqli_result) {
                $resultado->free();
            }
            if ($sentencia !== null) {
                $sentencia->close();
            }
        }
    }

    /* Clasificación general individual acumulada hasta $hastaEtapa */
    /* El script ya resta bonificaciones, suma penalizaciones, excluye abandonos y ordena por tiempo total */
    /* Requiere control de excepciones y finally */
    private function obtenerClasificacionGeneral(mysqli $conexion, int $hastaEtapa): array
    {
        $sentencia = null;
        $resultado = null;
        try {
            $sentencia = $conexion->prepare($this->leerScriptSQL("consultarClasificacionGeneral.sql"));
            $sentencia->bind_param("ii", $hastaEtapa, $hastaEtapa);
            $sentencia->execute();
            $resultado = $sentencia->get_result();

            $clasificacion = [];
            $posicion = 1;
            while ($fila = $resultado->fetch_assoc()) {
                $clasificacion[] = [
                    'posicion'     => $posicion++,
                    'dorsal'       => (int) $fila['dorsal'],
                    'ciclista'     => (string) $fila['ciclista'],
                    'nacionalidad' => (string) $fila['nacionalidad'],
                    'equipo'       => (string) $fila['equipo'],
                    'tiempo'       => (string) $fila['tiempo_total']
                ];
            }
            return $clasificacion;
        } catch (Exception $e) {
            throw new Exception("Error al consultar la clasificación general: " . $e->getMessage());
        } finally {
            if ($resultado instanceof mysqli_result) {
                $resultado->free();
            }
            if ($sentencia !== null) {
                $sentencia->close();
            }
        }
    }

    /* Clasificación general por equipos hasta $hastaEtapa (suma de los 3 mejores tiempos por etapa) */
    /* Requiere control de excepciones y finally */
    private function obtenerClasificacionEquipos(mysqli $conexion, int $hastaEtapa): array
    {
        $sentencia = null;
        $resultado = null;
        try {
            $sentencia = $conexion->prepare($this->leerScriptSQL("consultarClasificacionEquipos.sql"));
            $sentencia->bind_param("i", $hastaEtapa);
            $sentencia->execute();
            $resultado = $sentencia->get_result();

            /* Las filas llegan ordenadas por etapa, equipo y tiempo ascendente:
               los 3 primeros tiempos de cada etapa y equipo son los 3 mejores */
            $equipos = [];
            $corredoresContados = [];
            while ($fila = $resultado->fetch_assoc()) {
                $idEquipo = (int) $fila['id_equipo'];
                $clave = $fila['etapa'] . "-" . $idEquipo;

                $corredoresContados[$clave] = ($corredoresContados[$clave] ?? 0) + 1;
                if ($corredoresContados[$clave] > 3) {
                    continue;
                }

                if (!isset($equipos[$idEquipo])) {
                    $equipos[$idEquipo] = [
                        'codigo_uci' => (string) $fila['codigo_uci'],
                        'equipo'     => (string) $fila['equipo'],
                        'segundos'   => 0
                    ];
                }
                $equipos[$idEquipo]['segundos'] += (int) $fila['tiempo_segundos'];
            }

            /* Orden de menor a mayor tiempo total */
            usort($equipos, fn(array $a, array $b): int => $a['segundos'] <=> $b['segundos']);

            $clasificacion = [];
            foreach ($equipos as $indice => $equipo) {
                $clasificacion[] = [
                    'posicion'   => $indice + 1,
                    'codigo_uci' => $equipo['codigo_uci'],
                    'equipo'     => $equipo['equipo'],
                    'tiempo'     => $this->segundosEnTiempo($equipo['segundos'])
                ];
            }
            return $clasificacion;
        } catch (Exception $e) {
            throw new Exception("Error al consultar la clasificación por equipos: " . $e->getMessage());
        } finally {
            if ($resultado instanceof mysqli_result) {
                $resultado->free();
            }
            if ($sentencia !== null) {
                $sentencia->close();
            }
        }
    }

    /* Convierte segundos a "hh:mm:ss" (las horas pueden pasar de 24, igual que SEC_TO_TIME de MySQL) */
    private function segundosEnTiempo(int $segundos): string
    {
        return sprintf("%02d:%02d:%02d", intdiv($segundos, 3600), intdiv($segundos % 3600, 60), $segundos % 60);
    }

    /* Convierte cadenas de tiempo ("04h 58' 01''", "B : 10''") a segundos enteros */
    private function tiempoEnSegundos(string $tiempo): int
    {
        $limpio = trim(str_replace(['B :', 'P :', '+', 'h', "''", "'"], ' ', $tiempo));

        if ($limpio === '' || $limpio === '-') {
            return 0;
        }

        $partes = array_map('intval', preg_split('/\s+/', $limpio));

        if (count($partes) === 3) {
            return ($partes[0] * 3600) + ($partes[1] * 60) + $partes[2];
        }
        if (count($partes) === 2) {
            return ($partes[0] * 60) + $partes[1];
        }

        return $partes[0] ?? 0;
    }

} // Fin de la clase GestorBaseDatos
