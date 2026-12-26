!macro customHeader
  !ifdef MUI_BGCOLOR
    !undef MUI_BGCOLOR
  !endif
  !define MUI_BGCOLOR "F4F5FB"

  !ifdef MUI_TEXTCOLOR
    !undef MUI_TEXTCOLOR
  !endif
  !define MUI_TEXTCOLOR "1F2430"

  !ifdef MUI_HEADERIMAGE_RIGHT
    !undef MUI_HEADERIMAGE_RIGHT
  !endif
  !define MUI_HEADERIMAGE_RIGHT

  !ifdef MUI_WELCOMEPAGE_TITLE
    !undef MUI_WELCOMEPAGE_TITLE
  !endif
  !define MUI_WELCOMEPAGE_TITLE "Bienvenue dans Skript Draft"

  !ifdef MUI_WELCOMEPAGE_TEXT
    !undef MUI_WELCOMEPAGE_TEXT
  !endif
  !define MUI_WELCOMEPAGE_TEXT "Skript Draft est ton cahier numérique à carreaux : cours, formules, dessins, import de documents et assistant IA.$\r$\n$\r$\nCet assistant va l'installer sur ton ordinateur.$\r$\n$\r$\nTes cours seront enregistrés dans Documents\Skript Draft (ou dans le dossier « files » à côté du programme s'il n'est pas sur le disque C:). Tu pourras changer cet emplacement dans les paramètres."

  BrandingText "Skript Draft — mon cahier numérique"
!macroend





