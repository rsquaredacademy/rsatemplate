# Runs the code lines shown in the cards, exactly as written in ad-output.json, in a fresh session and compares what they
# print with the output shown in the ad. Run: Rscript verify-ad-code.R <dir containing orders.csv>
suppressMessages({ library(jsonlite); library(dplyr); library(rfm) })
args <- commandArgs(trailingOnly = TRUE)
dir_orders <- if (length(args)) args[1] else "F:/lms/poc-intro-r/content/_data/shopvibe/csv"
j <- read_json("ad-output.json", simplifyVector = FALSE)
txt <- function(lines) paste(lines, collapse = "\n")

# generic card: nothing off-screen except the working directory (library(dplyr) is its first line)
setwd(dir_orders)
g <- eval(parse(text = txt(j$generic$code)), new.env())
stopifnot(identical(as.character(g$payment_method), vapply(j$generic$rows, function(r) r$label, "")),
          identical(as.integer(g$n), vapply(j$generic$rows, function(r) as.integer(r$value), 1L)))
stopifnot(identical(capture.output(print(g)), unlist(j$generic$outLines)))
cat("generic: runs as written; prints", paste(g$payment_method, g$n, collapse = "; "), "\n")

# rfm card (sidebar and hero show the same code): nothing off-screen, rfm_data_orders ships with the package
res <- eval(parse(text = txt(j$rfm$code)), new.env())
header <- sprintf("# A tibble: %d × %d", nrow(res$rfm), ncol(res$rfm))
top <- res$rfm[1:3, c("customer_id", "rfm_score")]
stopifnot(identical(header, j$rfm$head),
          identical(unlist(j$rfm$table), names(top)),
          identical(as.character(top$customer_id), vapply(j$rfm$rows, function(r) r$label, "")),
          identical(format(top$rfm_score), vapply(j$rfm$rows, function(r) r$text, "")))
cat("rfm: runs as written; prints", header, "then", paste(top$customer_id, top$rfm_score, collapse = "; "), "
")
