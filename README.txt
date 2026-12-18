MACAU DAY TRIP PLANNER
Reviewer guide

Live website
https://macau-planner.deed.page/

Getting started

1. Extract the entire ZIP into a folder.
2. Open Macau-Day-Trip-Report.pdf to read the report. The editable Word file contains the same material.
3. Double-click Macau-Planner-Offline.html to run the planner in a modern browser with JavaScript enabled. No login, network connection, server or installation is needed for offline use.

The website, its five source files and the offline page retain the original Chinese interface. The English report and the descriptions below identify controls by position. The screenshot in the report reproduces the actual interface.

Using the planner on a desktop

The left panel contains the trip settings. The two tabs at the top select Basic on the left and Advanced on the right. The reset arrow is in the top right of this panel. The large teal button at the bottom generates a trip.

In Basic mode, the first row selects the entry port on the left and the exit port on the right. Peninsula Port is the first option in each list. Hengqin Port is the second. The next row sets the group size and total transport budget in MOP. The last row sets the departure time and latest arrival time.

In Advanced mode, select required stops by letter. The sliders, from top to bottom, represent Culture, Shopping, Daily Life and Entertainment. Expand the row above the teal button to change the times and daily walking limit.

The central map shows the peninsula to the north and Taipa, Cotai and Coloane to the south. Select a letter to see the details of that attraction. The right panel contains route choices and a chronological itinerary. The outlined button in the upper-right corner of the page exports the selected itinerary as a text file. On narrow screens, the panels stack vertically.

Quick verification

1. Reset the planner. The default trip runs from Peninsula Port at 09:00 to Hengqin Port by 21:00 for two people with MOP 120 available. The highest N/C route visits eight attractions for MOP 12, giving 0.667 visits per pataca.
2. Select the second route tab, Most Visits. The result has nine attractions, a group fare of MOP 24 and N/C of 0.375.
3. Switch to Advanced. Keep A and Q required, weights of 80, 40, 60 and 70, and a walking limit of 120 minutes. The recommended route has seven visits, lunch at C, dinner at R, N/C of 0.583 and a weighted score V/C of 0.920.
4. Reset. Use Peninsula Port at both ends, set the budget to zero and choose 15:00 as the latest arrival. The free route has four visits. A dash indicates that division by zero is undefined.
5. With the same zero budget, change only the exit to Hengqin Port. The planner reports that the budget cannot cover a crossing.

Package contents

Macau-Day-Trip-Report.pdf       Report for reading and printing
Macau-Day-Trip-Report.docx      Editable report
Macau-Planner-Offline.html     Self-contained offline application
src/index.html                Page structure, controls and map
src/style.css                 Desktop and mobile styles
src/mark.svg                  Website icon
src/app.js                    Interface, validation, rendering and trip export
src/planner.js                Data, travel options, search and itinerary reconstruction
data/attractions.csv          English index of 20 simulated attractions
data/transport-2p.csv         1,100 travel options for two people across 462 ordered pairs
tests/verify.cjs              Automated checks and short-window exhaustive comparisons
tests/results.txt             Recorded results for all 20 scenarios
tools/export-data.cjs         Exports the reference tables in English

Optional verification with Node.js

Run these commands from the extracted folder. The scripts use only built-in Node.js modules. They were tested with Node.js 24.24.0.

    node tests/verify.cjs
    node tools/export-data.cjs 2

The first command checks the original solver and prints the results. The first five scenarios use an independent exhaustive search to check the solver against the same transport rules. In the output, a sequence such as ACFJGDHR / 12 gives the attraction order followed by the group fare in MOP.

The second command regenerates the two English CSV files. Replace 2 with an integer from 1 to 50 to generate a fare table for another group size. The planner reads its own data from src/planner.js. Editing the CSV files does not change the application.

Scope

The schedules, locations and distances are simulated. All fares are for the entire group and exclude food and admission. A search that reaches its resource limit may provide a feasible route without proving that it is optimal. The report explains how the planner flags these results.
