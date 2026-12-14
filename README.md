# SpendWise — Simple Income & Expense Tracker

A small, browser-only personal finance app. Record daily income and expenses, view them on a calendar, and see your month-end totals and balance. No Node.js, database, account, or server is needed.

## Start the app

1. Open the `Expense-Calculator-App` folder.
2. Double-click `index.html` to open SpendWise in your web browser.
3. Add an income or expense with its description, amount, category, and date.

Your records are stored in this browser on this device using local storage. Use the same browser and device to see them again. Use **Export** to download the selected month's transactions as a CSV file for a backup.

## Features

- Add multiple income or expense items in one save, with a shared date and category
- Calendar markers and a selected-day transaction summary
- Monthly income, expenses, remaining balance, and spending rate
- Search and filter transactions by income or expense
- Income and expense period chart, expense category pie chart, and CSV export
- Loan tracking with lender or recipient names and received/repaid totals
- High-contrast dark theme
- Everyday calculator and monthly spending check
- Responsive layout for desktop and mobile
- Reads and upgrades transactions saved by the original simple tracker

## About the other folders

The `client/` and `server/` folders contain the earlier React and Node.js/MongoDB version. They are not used by the simple app in the project root. You can open `index.html` directly without installing or starting those components.

## Privacy and backup

SpendWise does not send transaction records to a server. Browser data can be lost if you clear this site's/browser storage or switch devices. Export CSV regularly if you want a separate backup.


