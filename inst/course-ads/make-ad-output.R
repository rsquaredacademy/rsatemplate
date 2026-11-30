# Actual output for the code card in the course ads (run: Rscript make-ad-output.R <path to ShopVibe orders.csv>).
# The code shown in the ad is the code below; the numbers in ad-output.json are what this script prints.
# Sidebar and hero show the same `code`; rfm output is a table (no bars): first 3 customers, customer_id and rfm_score of the printed tibble.
# generic: ShopVibe orders from the course data (F:/lms/poc-intro-r/content/_data/shopvibe/csv/orders.csv).
#          The course lessons attach dplyr, so the ad omits the library(dplyr) line.
# rfm:     rfm::rfm_data_orders (shipped with the rfm package); one call, the code shown is the code run.
args <- commandArgs(trailingOnly = TRUE)
orders_csv <- if (length(args)) args[1] else "F:/lms/poc-intro-r/content/_data/shopvibe/csv/orders.csv"
suppressMessages({ library(dplyr); library(rfm); library(jsonlite) })

# --- generic snippet: the sidebar card shows exactly these lines (library(dplyr) + the pipeline starting at read.csv) ---
gen <- read.csv(orders_csv) |>
  count(payment_method) |>
  slice_max(n, n = 3)
print(gen)
gen_lines <- capture.output(print(gen))  # R's own print, shown verbatim in the ad

# --- rfm snippet: the workhorse call, shown identically in the sidebar and the hero card ---
rfm_result <- rfm_data_orders |>
  rfm_table_order(customer_id,
    order_date, revenue,
    as.Date("2006-12-31"))
print(rfm_result)
rfm_top <- rfm_result$rfm[1:3, c("customer_id", "rfm_score")]  # the ad shows the first 3 customers and these 2 columns
print(rfm_top)

out <- list(
  generic = list(file = "orders.R", source = "ShopVibe orders (course data), 9,500 orders",
    code = c('library(dplyr)', 'read.csv("orders.csv") |>', '  count(payment_method) |>', '  slice_max(n, n = 3)'),
    codeWide = c('library(dplyr)', 'read.csv("orders.csv") |>', '  count(payment_method) |>', '  slice_max(n, n = 3)'),
    outLines = gen_lines,
    rows = lapply(seq_len(nrow(gen)), function(i) list(label = gen$payment_method[i], value = gen$n[i], text = format(gen$n[i])))),
  rfm = list(file = "rfm.R", source = "rfm::rfm_data_orders (995 customers)",
    head = sprintf("# A tibble: %d × %d", nrow(rfm_result$rfm), ncol(rfm_result$rfm)),
    table = c("customer_id", "rfm_score"),
    code = c("rfm_data_orders |>", "  rfm_table_order(customer_id,", "    order_date, revenue,", "    as.Date(\"2006-12-31\"))"),
    rows = lapply(1:3, function(i) list(label = rfm_top$customer_id[i], value = rfm_top$rfm_score[i], text = format(rfm_top$rfm_score[i]))))
)
write_json(out, "ad-output.json", auto_unbox = TRUE, pretty = TRUE)
cat("wrote ad-output.json\n")
