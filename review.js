
"use strict";

document.addEventListener("DOMContentLoaded", loadAnswerReview);

async function loadAnswerReview() {
    const message = document.getElementById("reviewMessage");
    const questionsContainer =
        document.getElementById("reviewQuestions");

    if (message) {
        message.textContent = "";
        message.style.display = "none";
    }

    try {
        let currentCandidate = window.slogonVerifiedCandidate || null;
        if (!currentCandidate && window.slogonMePromise) {
            try {
                const meData = await window.slogonMePromise;
                if (meData && meData.candidate) currentCandidate = meData.candidate;
            } catch (e) {}
        }

        const currentUid = currentCandidate && currentCandidate.userId
            ? String(currentCandidate.userId).trim().toLowerCase()
            : "";

        // Load the result saved when the exam was submitted.
        let result = null;
        const savedResult = localStorage.getItem("examResult");
        if (savedResult) {
            try {
                const parsed = JSON.parse(savedResult);
                const cachedUid = parsed && parsed.candidate
                    ? String(parsed.candidate.userId || parsed.candidate.registerNumber || "").trim().toLowerCase()
                    : "";
                if (!currentUid || !cachedUid || cachedUid === currentUid) {
                    result = parsed;
                } else {
                    localStorage.removeItem("examResult");
                }
            } catch (e) {}
        }

        // Fallback to latest server-saved result if localStorage is missing or belonged to another user
        if (!result) {
            const latestRes = await fetch("/api/student/results/latest", {
                cache: "no-store",
                credentials: "same-origin"
            });
            if (latestRes.ok) {
                const latestData = await latestRes.json();
                if (latestData && latestData.success && latestData.result) {
                    result = latestData.result;
                }
            }
        }

        if (!result) {
            throw new Error(
                "No submitted result was found. Please complete an exam first."
            );
        }

        // Use questions snapshot from exam result if available; otherwise fetch the specific test dynamically
        let questions = Array.isArray(result.questions) && result.questions.length > 0 ? result.questions : null;

        if (!questions) {
            const activeTestId = String(result.testId || localStorage.getItem("selectedMockTest") || "mock01").trim();
            let response = await fetch(`/api/exams/${encodeURIComponent(activeTestId)}/review`, {
                cache: "no-store",
                credentials: "same-origin"
            });

            if (!response.ok) {
                response = await fetch(`/api/mock-tests/${encodeURIComponent(activeTestId)}/questions`, {
                    cache: "no-store",
                    credentials: "same-origin"
                });
            }

            if (!response.ok) {
                throw new Error(
                    "The question bank could not be loaded."
                );
            }

            const apiResult = await response.json();
            questions = Array.isArray(apiResult) ? apiResult : (apiResult.questions || []);
        }

        if (!Array.isArray(questions) || questions.length === 0) {
            throw new Error("The question bank format is invalid.");
        }

        const answers = result.answers || {};
        const candidate = result.candidate || {};
        const examTitle = result.testTitle || (candidate && candidate.exam) || localStorage.getItem("currentExamTitle") || "Mock Test";
        const examSubject = result.subject || (candidate && candidate.subject) || localStorage.getItem("currentExamSubject") || "General Paper";

        document.getElementById("reviewCandidate").textContent =
            "Candidate: " + (candidate.name || "Not available") +
            " | Register Number: " +
            (candidate.registerNumber || candidate.userId || "Not available") +
            " | Subject: " + examSubject +
            " | Exam: " + examTitle;

        document.getElementById("reviewSummary").textContent =
            "Total: " + result.totalQuestions +
            " | Correct: " + result.correct +
            " | Incorrect: " + result.wrong +
            " | Unanswered: " + result.unanswered;

        if (questions.length === 0) {
            throw new Error("No questions were found.");
        }

        if (questionsContainer) {
            questionsContainer.innerHTML = "";
        }

        // Display questions in their original order.
        questions.forEach(function (question, index) {
            const questionId = String(question.id !== undefined ? question.id : (question.number !== undefined ? question.number : index + 1));
            const correctAnswer = String(
                question.correctAnswer || question.answer || ""
            ).trim().toUpperCase();

            const selectedAnswer = String(
                answers[questionId] !== undefined ? answers[questionId] : (answers[String(index + 1)] || "")
            ).trim().toUpperCase();

            let status;
            let statusClass;

            if (!selectedAnswer) {
                status = "Unanswered";
                statusClass = "review-unanswered";
            } else if (selectedAnswer === correctAnswer) {
                status = "Correct";
                statusClass = "review-correct";
            } else {
                status = "Incorrect";
                statusClass = "review-incorrect";
            }

            const card = document.createElement("article");
            card.className = "review-card";

            const statusBadge = document.createElement("span");
            statusBadge.className =
                "review-status " + statusClass;
            statusBadge.textContent = status;
            card.appendChild(statusBadge);

            const qHeader = document.createElement("div");
            qHeader.style.cssText = "font-size: 11px; font-weight: 800; color: #0F8B6D; letter-spacing: 0.8px; margin: 10px 0 6px; text-transform: uppercase;";
            qHeader.textContent = "Question " + (index + 1);
            card.appendChild(qHeader);

            const qBody = document.createElement("div");
            qBody.className = "review-question-body";
            if (typeof window.renderNeatQuestion === "function") {
                qBody.innerHTML = window.renderNeatQuestion(question.question || "", question.options || null);
            } else {
                qBody.textContent = question.question || "";
            }
            card.appendChild(qBody);

            // Show all options, highlighting the correct one
            // and the candidate's incorrect selection.
            const options = question.options || {};

            ["A", "B", "C", "D"].forEach(function (key) {
                if (typeof options[key] === "undefined") {
                    return;
                }

                const option = document.createElement("div");
                option.className = "review-option";

                if (key === correctAnswer) {
                    option.classList.add("correct-option");
                }

                if (
                    key === selectedAnswer &&
                    selectedAnswer !== correctAnswer
                ) {
                    option.classList.add("selected-wrong");
                }

                let label = key + ". " + options[key];

                if (key === correctAnswer) {
                    label += " — Correct Answer";
                }

                if (key === selectedAnswer) {
                    label += " — Your Answer";
                }

                option.textContent = label;
                card.appendChild(option);
            });

            const answerSummary = document.createElement("p");
            answerSummary.className = "review-meta";

            answerSummary.textContent =
                "Your answer: " +
                (selectedAnswer
                    ? selectedAnswer + ". " +
                      (options[selectedAnswer] || "")
                    : "Not answered") +
                " | Correct answer: " +
                (correctAnswer
                    ? correctAnswer + ". " +
                      (options[correctAnswer] || "")
                    : "Answer key unavailable");

            card.appendChild(answerSummary);

            const explanationBox = document.createElement("div");
            explanationBox.className = "review-explanation";

            const explanationHeading = document.createElement("h3");
            explanationHeading.textContent = "Explanation";
            explanationBox.appendChild(explanationHeading);

            const explanationText = document.createElement("p");
            explanationText.textContent =
                question.explanation ||
                "No explanation has been added to this question yet.";

            explanationBox.appendChild(explanationText);
            card.appendChild(explanationBox);

            questionsContainer.appendChild(card);
        });

        if (message) {
            message.textContent = "";
            message.style.display = "none";
        }
        if (window.SLOGONLoader) {
            window.SLOGONLoader.hide();
        }

    } catch (error) {
        if (window.SLOGONLoader) {
            window.SLOGONLoader.hide();
        }
        if (questionsContainer) questionsContainer.innerHTML = "";
        console.error("Answer review error:", error);

        if (message) {
            message.style.display = "";
            message.className = "review-error";
            message.textContent =
                error.message ||
                "Unable to load the answer review.";
        }
    }
}
