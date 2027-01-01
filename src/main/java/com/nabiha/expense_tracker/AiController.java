package com.nabiha.expense_tracker;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ai")
public class AiController {

    private final RestClient restClient = RestClient.create();

    @Value("${gemini.api-key}")
    private String apiKey;

    @Value("${gemini.model}")
    private String model;

    public record ParseRequest(String text) {}

    @PostMapping(value = "/parse", produces = MediaType.APPLICATION_JSON_VALUE)
    @SuppressWarnings("unchecked")
    public String parse(@RequestBody ParseRequest request) {
        if (request.text() == null || request.text().isBlank() || request.text().length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter a short sentence (up to 200 characters).");
        }
        String today = LocalDate.now(ZoneId.of("Asia/Kolkata")).toString();
        String prompt = "Today's date is " + today + ". Turn this sentence into one expense. "
                + "Reply with JSON only, using exactly these keys: "
                + "title (short text), amount (number), "
                + "category (one of Food, Travel, Fun, Shopping, Bills, Healthcare, Other), "
                + "expenseDate (YYYY-MM-DD). Sentence: " + request.text();

        Map<String, Object> body = Map.of(
                "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
                "generationConfig", Map.of(
                        "responseMimeType", "application/json",
                        "thinkingConfig", Map.of("thinkingLevel", "low")
                )
        );

        String url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
        long start = System.currentTimeMillis();
        Map<String, Object> response;
        try {
            response = restClient.post()
                    .uri(url)
                    .header("x-goog-api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);
        } catch (RestClientResponseException e) {
            System.out.println("Gemini error " + e.getStatusCode() + ": " + e.getResponseBodyAsString());
            if (e.getStatusCode().value() == 429) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "The free AI limit for today is used up.");
            }
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The AI service is busy. Please try again in a moment.");
        }
        System.out.println("Gemini call took " + (System.currentTimeMillis() - start) + " ms");
        List<Map<String, Object>> candidates = (List<Map<String, Object>>) response.get("candidates");
        Map<String, Object> content = (Map<String, Object>) candidates.get(0).get("content");
        List<Map<String, Object>> parts = (List<Map<String, Object>>) content.get("parts");
        return (String) parts.get(0).get("text");
    }
}