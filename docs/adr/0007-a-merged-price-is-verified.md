---
status: superseded by 0010
---

# A merged price is verified

A price in the catalogue is verified. The checker may have accepted it, or a person may have merged it after a flag. The page says "Verified against {source}, sources checked {month}" either way. It does not say the price is live, or that a traveller will be charged it.

## Considered options

- Say verified only when the checker passed, and use a quieter sentence for a price a person merged despite a flag. Rejected because one page would then carry two claims about the same kind of number.

## Consequences

The flag lives in the pull request description and the run log. It is not shown on the page. The log still records that the checker flagged the price, so the accept rate stays visible.
