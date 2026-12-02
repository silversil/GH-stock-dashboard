# Stock Gap · Magento

## Dashboard stagione

Apri `season.html` o il collegamento **Dashboard stagione** dalle altre dashboard. Carica il CSV Magento (colonne `SKU` e `Season Drop`/`season_drop`) e l’Excel BestStore. Il primo foglio viene letto dalla riga 3: SKU in B, anno in E, stagione in F. `I`/`A` diventano `FW`, `E`/`S` diventano `SS`: ad esempio `23` + `I` → `FW23`.

Il matching riutilizza le regole condivise: normalizzazione di punti e spazi, rimozione `OT-` dal CSV, match esatto, prefisso di tre caratteri e contenimento non ambiguo. I semplici senza match diretto ereditano la stagione dal padre presente nel CSV (SKU padre + trattino + taglia, prefisso più lungo). Le righe Magento `OUTLET-SS`, `OUTLET-FW` e `CORE` sono escluse dal confronto e dall’export; possono ancora identificare il padre di semplici non outlet. Anni/stagioni non validi, match ambigui e stagioni BestStore discordanti sono evidenziati come **Da verificare**, senza proporre aggiornamenti incerti.

La pagina mostra **Coincidono**, **Da aggiornare**, **Da verificare** e il conteggio degli articoli OUTLET/CORE esclusi, con ricerca SKU e pagine da 100 righe. **Scarica CSV differenze** esporta tutte le differenze certe indipendentemente dai filtri, con tutte le colonne e i valori originali del CSV, aggiungendo soltanto `SEASON BST` in penultima posizione (prima di Brand nel file fornito). La colonna Season Drop originale resta invariata. I prefissi `MAIN-` e `PRE-` sono ignorati nel confronto. Gli SKU restano quelli originali Magento, ordinati Z–A, con i figli sopra il relativo padre. I file sono elaborati localmente nel browser, in un Web Worker per mantenere utilizzabile l’interfaccia durante la lettura degli Excel grandi. Servire la pagina via HTTP. La libreria SheetJS 0.18.5 è inclusa in vendor con licenza Apache 2.0, quindi la dashboard stagione non richiede CDN esterni.

Verifica: `node season.test.cjs`.

## Dashboard prezzi di acquisto

Apri `pmp.html` oppure il collegamento **Prezzi di acquisto** dalla dashboard originale.
Carica il CSV Magento e l’Excel negozi: il primo foglio deve contenere `Articolo`/`SKU` e `Costo Uni   PM` (gli spazi nell’intestazione possono variare). Non serve l’anagrafica.

La nuova pagina usa lo stesso codice di matching di Stock Gap. Per ogni SKU Magento calcola la media aritmetica dei PMP numerici delle righe Excel abbinate, senza pesare le quantità e senza filtrare le giacenze. I valori zero partecipano alla media; celle vuote o non numeriche e match ambigui sono esclusi e disponibili in un report scaricabile. Come nella dashboard originale, le righe dei negozi PUSH vengono ignorate.

**Scarica Excel completo** conserva tutte le righe, le colonne e i valori del CSV Magento, inclusi gli SKU duplicati e gli zeri iniziali, aggiungendo `PMP NEGOZI`. Senza PMP valido la cella resta vuota. Con la colonna Product Type, il matching usa solo i configurabili e copia il loro PMP identico sui semplici con SKU padre seguito da trattino e suffisso taglia. Se più padri condividono un prefisso, viene scelto il più lungo. I semplici senza padre presente nel CSV restano senza PMP. L’output raggruppa gli SKU da Z ad A, con ogni configurabile subito sotto i propri figli. Tutte le righe originali restano presenti, inclusi i configurabili senza figli e i semplici senza padre. Le colonne C, D, E e F vengono convertite in numeri senza valuta; le celle vuote restano vuote e i valori non numerici vengono preservati. I filtri riguardano soltanto l’anteprima. Se il CSV contiene già `PMP NEGOZI`, il caricamento richiede il CSV originale per evitare colonne duplicate o sovrascritture implicite. Il calcolo conserva la precisione; l’anteprima mostra fino a sei decimali. I dati vengono elaborati nel browser.

Verifica della logica: `node pmp.test.cjs`.

È supportato anche il formato di `PMP TUTTI NEGOZI.xlsx`: titolo iniziale, intestazioni `Cod`, `Descrizione`, `Esistenza`, `Costo Uni PM` e negozi indicati da righe di separazione. Ogni articolo eredita il negozio della sezione; titoli, righe vuote e separatori non partecipano alla media. Il report delle esclusioni mantiene i numeri di riga originali dell’Excel.

Dashboard interattiva per trovare, negozio per negozio, le SKU con giacenza positiva che non risultano nell’inventario centrale esportato da **Magento**.

## Uso

1. Apri la dashboard online.
2. Carica l’Excel delle giacenze dei negozi.
3. Carica il CSV Magento che elenca le SKU presenti nel magazzino centrale.
4. Carica il file anagrafica con tutte le combinazioni SKU–taglia–barcode disponibili.
5. Scegli la vista: assenti nel centrale, presenti per verificare il matching, match ambigui oppure tutte le SKU.
6. Nella vista di verifica confronta direttamente `SKU Excel` e `SKU CSV`; il Brand mostrato proviene esclusivamente dalla riga CSV abbinata.
7. Filtra per uno o più negozi, Brand, quantità minima, SKU o descrizione. Nel filtro Negozio puoi selezionare più caselle contemporaneamente; **Tutti i negozi** azzera la selezione specifica.
8. Ordina i risultati per giacenza o SKU.
9. Premi **Scarica Excel** per esportare tutte le righe che rispettano i filtri attivi, non soltanto quelle già caricate a schermo. Per ciascuna SKU selezionata, taglie, barcode e descrizione provengono dall’anagrafica; la giacenza proviene dall’Excel negozi e vale `0` quando la combinazione non è presente. Lo stesso barcode presente in più negozi occupa una sola riga: le giacenze vengono sommate e vengono concatenate soltanto le sigle dei negozi con quantità diversa da zero, per esempio `ST01 + ST03`. Per le righe a zero in tutti i negozi restano visibili tutte le sigle del perimetro filtrato. Dopo tutti i figli viene aggiunta una riga padre con il solo SKU. Le colonne sono `SKU esploso con i figli`, `taglia`, `barcode`, `giacenza`, `negozio` e `descrizione`. Le taglie testuali seguono l’ordine `XXS`, `XS`, `S`, `M`, `L`, `XL`, `XXL`, `3XL`, `4XL`; quelle numeriche restano in ordine crescente e le mezze taglie indicate con un trattino vengono convertite in decimali (`6-` → `6.5`). Se alcune SKU filtrate non esistono nell’anagrafica, l’Excel viene comunque creato: le SKU trovate sono nel foglio `Risultati` e quelle mancanti nel foglio `SKU non trovate`.

I tre file vengono elaborati soltanto nel browser: SKU e giacenze non vengono caricati su GitHub o su altri server. Per aggiornare i dati basta caricare nuovamente i file.

## Formato del file

La dashboard legge il primo foglio e riconosce automaticamente colonne equivalenti a:

- `Descr. Negozio`
- `Articolo` (SKU)
- `Descrizione Articolo`
- `Descrizione Taglia`
- `BCR` (barcode)
- `Qtà in stock`

Le righe `PUSH` eventualmente presenti nell’Excel vengono ignorate. Il CSV deve contenere almeno la colonna `SKU`; la colonna `Brand` alimenta il filtro marchio.

Il file anagrafica può essere CSV o Excel. La dashboard individua anche un’intestazione preceduta da righe titolo e richiede le colonne `CODICE`, `DESCRIPTION`, `TG` e `BARCODE`. I prefissi `=` usati dal CSV e gli asterischi finali sulle taglie vengono rimossi durante l’elaborazione. Le righe anagrafiche senza barcode vengono escluse dall’Excel esportato; la riga padre della SKU resta presente.

Il collegamento tra Excel negozi e anagrafica usa lo SKU esatto senza distinzione tra maiuscole e minuscole. Punti e spazi interni vengono preservati, così codici distinti come `NBLNBML574OB.D` e `NBLNBML574OBD` non vengono fusi.

Per il confronto, spazi e punti vengono rimossi da entrambi i codici e `OT-` viene rimosso dagli SKU del CSV. La dashboard riconosce match identici, la convenzione The North Face `NFC0…` nell’Excel ↔ `NF0…` in Magento, SKU Magento precedute dal comune prefisso di tre caratteri nell’Excel e, come fallback, SKU Magento contenute nel codice Excel. I match multipli della stessa lunghezza sono considerati ambigui e hanno una vista dedicata.

“0 identici senza prefisso” non significa che non sia stato trovato alcun match: significa solo che nessun codice Excel coincide carattere per carattere con quello CSV dopo la normalizzazione. Il totale riconosciuto comprende anche i match ottenuti togliendo il prefisso di tre lettere e quelli contenuti come varianti.

## Avvio locale

Il file delle giacenze è escluso intenzionalmente dal repository. La pagina deve essere servita via HTTP. Per esempio:

```powershell
python -m http.server 8000
```

Poi apri `http://localhost:8000`.

L’Excel PMP blocca prima riga e prima colonna (riquadri fissi da B2), presenta le intestazioni in grassetto e colora tutta la colonna K di giallo #FFFF00. L’esportazione formattata usa ExcelJS 4.4.0 incluso in vendor con licenza MIT.

Il filtro Negozi della dashboard PMP consente selezione multipla e limita sia anteprima sia download agli articoli abbinati ai negozi selezionati, con tutti i figli Magento e il configurabile. Anche la media PMP e il report delle esclusioni usano soltanto quei negozi. Gli articoli abbinati con PMP non valido restano con prezzo vuoto. Tutti i negozi ripristina l’export completo; vista e ricerca restano filtri della sola anteprima.

L’ultima colonna dell’Excel PMP è Negozio: elenca i negozi abbinati all’articolo e inclusi nella selezione, separati da /, anche sui figli. Il negozio resta indicato quando il PMP è vuoto o non valido.

I figli nell’Excel PMP sono ordinati per taglia crescente all’interno di ogni configurabile: XXS, XS, S, M, L, XL, 2XL, 3XL e successive; le taglie numeriche sono ordinate per valore, comprese quelle decimali. SKU originali e posizione finale del configurabile sono conservati.

L’export PMP termina con PMP NEGOZI, Brand e Negozio. Brand proviene dalla colonna Brand/Marca del CSV, spostata senza duplicarla; in assenza della colonna sorgente resta vuoto.

Se il CSV Magento contiene Title, l’export PMP la posiziona subito dopo Tipologia, mantenendo il testo originale. Se Tipologia manca, Title conserva la posizione originale.
La dashboard PMP supporta anche il report negozi con sole colonne Cod, Descrizione e Costo Uni PM. PUSH è incluso nei prezzi e nel filtro negozi. La variante Timberland TBL TB110361 W 713 corrisponde a TB110361713. Solo PMP NEGOZI è giallo, indipendentemente dalla posizione. Product Name è riconosciuto come titolo.
