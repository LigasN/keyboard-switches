# Porównanie switchy

Strona, która porównuje moje switche do klawiatury i eksportuje grafiki PNG do druku (do 8K, A1 przy 300 dpi i więcej).

## Uruchomienie

Kliknij dwukrotnie `start.bat` albo wpisz `python server.py`. Strona otworzy się pod `http://127.0.0.1:8765/`.

Strona musi działać przez ten lokalny serwer. Gdy otworzysz `index.html` prosto z dysku, przeglądarka nie pozwoli wyeksportować grafiki z obrazkami.

## Struktura

```
switches/
  <Nazwa switcha>/
    switch.json   dane: typ, silent, parametry
    avatar.png    zdjęcie/render switcha (najlepiej PNG z przezroczystym tłem)
    chart.png     wykres siły z dokumentacji
  _szablon/       wzór nowego switcha (foldery z "_" na początku są pomijane)
```

Lista switchy jest budowana na bieżąco z folderów. Aby dodać, usunąć lub przemianować switch, zmień folder i kliknij **Odśwież dane z folderów**.

- Obrazki mogą mieć rozszerzenie png, jpg, webp, svg lub avif. Nazwa avatara musi zawierać słowo `avatar`, a wykresu słowo `chart` albo `wykres`.
- `type` to `linear`, `tactile` albo `clicky`. Od niego zależy kolor switcha na grafikach. Pole `silent` dokłada plakietkę SILENT.
- Pole `order` ustala kolejność, a `accent` (np. `"#ff8800"`) nadpisuje kolor.
- Parametry liczbowe w `specs` podawaj jako liczby: siły w gf, skoki w mm. Puste wartości pokazują się jako „—”.

## Eksport

- **Plakat** pokazuje karty wybranych switchy: avatar, typ, parametry i wykres.
- **Wykres porównawczy** zestawia słupkami siłę aktywacji, siłę dobicia, pre-travel i skok całkowity.
- **Karta jednego switcha** to osobna grafika dla każdego switcha. Jest też przycisk eksportu wszystkich naraz.

Wszystko oprócz zdjęć jest rysowane wektorowo w docelowej rozdzielczości, więc tekst i słupki są ostre nawet w 8K. Ostrość avatara i wykresu zależy od plików źródłowych, dlatego warto wrzucać jak największe. Zapisany PNG ma ustawione DPI, więc program do druku od razu zna rozmiar w centymetrach.

Wartości w `specs` pochodzą z kart produktów. Linki są w polu `sources`. Przed drukiem warto je porównać z dokumentacją.
