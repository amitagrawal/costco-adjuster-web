function round2(n) {
    return Math.round(n * 100) / 100;
}
function formatUsd(n) {
    const rounded = round2(n);
    const abs = Math.abs(rounded).toFixed(2);
    return rounded < 0 ? `-$${abs}` : `$${abs}`;
}
function requiredText(value, field) {
    const trimmed = (value ?? "").trim();
    if (!trimmed) {
        throw new Error(`buildRequestText: ${field} is required`);
    }
    return trimmed;
}
function requiredMoney(value, field) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new Error(`buildRequestText: ${field} must be a finite number`);
    }
    return round2(value);
}
export function buildRequestText(input) {
    const orderNumber = requiredText(input.orderNumber, "orderNumber");
    const itemNumber = requiredText(input.itemNumber, "itemNumber");
    const purchaseDate = requiredText(input.purchaseDate, "purchaseDate");
    const pricePaid = requiredMoney(input.pricePaid, "pricePaid");
    const currentPrice = requiredMoney(input.currentPrice, "currentPrice");
    const quantity = input.quantity ?? 1;
    if (!Number.isFinite(quantity) || quantity < 1) {
        throw new Error("buildRequestText: quantity must be at least 1");
    }
    const perUnit = round2(pricePaid - currentPrice);
    const total = round2(perUnit * quantity);
    const difference = quantity > 1
        ? `${formatUsd(perUnit)} per unit (${formatUsd(total)} total)`
        : formatUsd(perUnit);
    const lines = [
        "Hello Costco Customer Service,",
        "",
        "I'd like to request a price adjustment on an order I placed with Costco.com.",
        "",
        `Order number: ${orderNumber}`,
        `Item number: ${itemNumber}`,
    ];
    const itemName = (input.itemName ?? "").trim();
    if (itemName)
        lines.push(`Item: ${itemName}`);
    lines.push(`Purchase date: ${purchaseDate}`, `Quantity: ${quantity}`, `Price paid: ${formatUsd(pricePaid)}`, `Current price: ${formatUsd(currentPrice)}`, `Difference: ${difference}`, "");
    const promoEndsAt = (input.promoEndsAt ?? "").trim();
    if (promoEndsAt) {
        lines.push(`The promotional price is active through ${promoEndsAt}.`);
    }
    lines.push("Could you please apply a price adjustment for the difference to my original payment method?", "", "Thank you,");
    return lines.join("\n");
}
